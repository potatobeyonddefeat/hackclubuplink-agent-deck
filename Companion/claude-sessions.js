function validId(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9._:-]{1,160}$/.test(value)
}

// This small, in-memory record stays with the CLI across companion restarts.
export class ClaudeState {
  activity = 'idle'
  dialog = false
  menu = false
  pending = new Set()

  get state() {
    if (this.pending.size || this.dialog) return 'waiting'
    if (this.menu && this.activity === 'idle') return 'menu'
    return this.activity
  }

  accept({ hook_event_name: name, notification_type, tool_name, tool_use_id }) {
    if (tool_use_id !== undefined && !validId(tool_use_id)) return false
    const pending = this.pending
    switch (name) {
      case 'SessionStart':
        break
      case 'DialogOpen':
        this.dialog = true
        break
      case 'DialogClose':
        this.dialog = false
        pending.delete('attention')
        break
      case 'MenuOpen':
      case 'MenuClose':
        this.menu = name === 'MenuOpen'
        break
      case 'UserPromptSubmit':
        pending.clear()
        this.activity = 'running'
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
            if (this.activity === 'running' && !pending.size) pending.add('prompt')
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
        this.activity = name === 'StopFailure' ? 'failed' : 'idle'
        break
      default:
        return false
    }
    return true
  }
}

// Direct hook clients from earlier launches have no heartbeat. Let them age
// out instead of leaving their last known state on the deck indefinitely.
export class ClaudeSessions {
  sessions = new Map()

  constructor(deck) {
    this.deck = deck
  }

  accept(event) {
    const { hook_event_name: name, session_id: id, project } = event
    if (!validId(id)) return false
    let record = this.sessions.get(id)
    if (!record) {
      if (name !== 'SessionStart' && name !== 'UserPromptSubmit') return false
      if (!this.deck.freeSlot || typeof project !== 'string' || !project.trim() ||
          project.length > 48 || /[\/\\\x00-\x1f]/.test(project)) return false
      const slot = this.deck.freeSlot
      this.deck.add('Claude Code', project, slot)
      record = { slot, status: new ClaudeState() }
      this.sessions.set(id, record)
    }
    if (name === 'SessionEnd') {
      this.sessions.delete(id)
      this.deck.remove(record.slot)
      return true
    }
    if (!record.status.accept(event)) return false
    record.seen = Date.now()
    this.deck.setState(record.slot, record.status.state)
    return true
  }

  expire(now = Date.now()) {
    for (const [id, record] of this.sessions) {
      if (now - record.seen >= 60000) {
        this.sessions.delete(id)
        this.deck.remove(record.slot)
      } else if (now - record.seen >= 8000) this.deck.setState(record.slot, 'stale')
    }
  }
}
