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
      record = { slot, pending: new Set() }
      this.sessions.set(id, record)
    }
    const { slot, pending } = record
    const session = deck.sessions.get(slot)
    const update = state => deck.setState(slot, state)
    switch (name) {
      case 'SessionStart':
        break
      case 'UserPromptSubmit':
        pending.clear()
        update('running')
        break
      case 'PreToolUse':
        if (!['AskUserQuestion', 'ExitPlanMode'].includes(tool_name)) return false
        // Both the tool and the permission prompt can refer to the same request.
        // fall through
      case 'PermissionRequest':
        pending.add(tool_use_id ?? 'prompt')
        update('waiting')
        break
      case 'Notification':
        if (notification_type === 'elicitation_response') {
          pending.delete('elicitation')
          if (session.state === 'waiting' && !pending.size) update('running')
        } else if (notification_type === 'elicitation_dialog') {
          pending.add('elicitation')
          update('waiting')
        } else if (notification_type === 'permission_prompt') {
          if (session.state === 'running') {
            pending.add('prompt')
            update('waiting')
          }
        } else return false
        break
      case 'PostToolUse':
      case 'PostToolUseFailure':
        pending.delete('prompt')
        pending.delete(tool_use_id)
        if (session.state === 'waiting' && !pending.size) update('running')
        break
      case 'Stop':
      case 'Interrupt':
      case 'StopFailure':
        pending.clear()
        update(name === 'StopFailure' ? 'failed' : 'idle')
        break
      case 'SessionEnd':
        this.sessions.delete(id)
        deck.remove(slot)
        break
      default:
        return false
    }
    return true
  }
}
