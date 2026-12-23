const identifier = /^[a-zA-Z0-9._:-]{1,160}$/

function validId(value) {
  return typeof value === 'string' && identifier.test(value)
}

export class ClaudeSessions {
  sessions = new Map()

  constructor(deck) {
    this.deck = deck
  }

  accept({ hook_event_name: name, session_id: id, project, notification_type, tool_name, tool_use_id }) {
    if (!validId(id) || (tool_use_id !== undefined && !validId(tool_use_id))) return false
    const deck = this.deck
    let record = this.sessions.get(id)
    if (!record) {
      // Late tool events must never bring back a session that already ended.
      if (name !== 'SessionStart' && name !== 'UserPromptSubmit') return false
      if (!deck.freeSlot || typeof project !== 'string' || !project.trim() ||
          project.length > 48 || /[\/\\\x00-\x1f]/.test(project)) return false
      const slot = deck.freeSlot
      deck.add('Claude Code', project, slot)
      record = { slot, activity: 'idle', dialog: false, pending: new Set() }
      this.sessions.set(id, record)
    }
    const { slot, pending } = record
    switch (name) {
      case 'SessionStart':
        break
      case 'DialogOpen':
        record.dialog = true
        break
      case 'DialogClose':
        record.dialog = false
        pending.delete('attention')
        break
      case 'UserPromptSubmit':
        pending.clear()
        record.activity = 'running'
        break
      case 'PreToolUse':
        if (!['AskUserQuestion', 'ExitPlanMode'].includes(tool_name)) return false
        // Both the tool and the permission prompt can refer to the same request.
        // fall through
      case 'PermissionRequest':
        pending.add(tool_use_id ?? 'prompt')
        break
      case 'Notification':
        switch (notification_type) {
          case 'agent_needs_input':
            pending.add('attention')
            break
          case 'agent_completed':
            pending.delete('attention')
            break
          case 'elicitation_dialog':
          case 'elicitation_url_dialog':
            pending.add('elicitation')
            break
          case 'elicitation_response':
          case 'elicitation_complete':
            pending.delete('elicitation')
            break
          case 'permission_prompt':
            if (record.activity === 'running' && !pending.size) pending.add('prompt')
            break
          default:
            return false
        }
        break
      case 'PostToolUse':
      case 'PostToolUseFailure':
        pending.delete('prompt')
        pending.delete(tool_use_id)
        break
      case 'Stop':
      case 'Interrupt':
      case 'StopFailure':
        pending.clear()
        record.activity = name === 'StopFailure' ? 'failed' : 'idle'
        break
      case 'SessionEnd':
        this.sessions.delete(id)
        deck.remove(slot)
        return true
      default:
        return false
    }
    // A settings dialog can cover an idle session or a running turn. Closing
    // it must not resolve an outstanding tool request.
    deck.setState(slot, record.dialog || pending.size ? 'waiting' : record.activity)
    return true
  }
}
