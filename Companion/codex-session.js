const requests = new Set([
  'item/commandExecution/requestApproval', 'item/fileChange/requestApproval',
  'item/permissions/requestApproval', 'item/tool/requestUserInput', 'mcpServer/elicitation/request',
])

export class CodexSession {
  opening = new Set()
  pending = new Set()
  question = false
  blocked = false

  get state() {
    if (this.blocked || this.pending.size || this.question) return 'waiting'
    return this.activity
  }

  client({ id, method }) {
    if (['thread/start', 'thread/resume', 'thread/fork'].includes(method)) this.opening.add(id)
  }

  reset(activity) {
    this.pending.clear()
    this.question = false
    this.blocked = false
    this.activity = activity
  }

  status({ type, activeFlags = [] }) {
    if (type === 'active') {
      this.activity = 'running'
      this.blocked = activeFlags.some(flag => flag === 'waitingOnApproval' || flag === 'waitingOnUserInput')
    } else if (type === 'systemError') this.reset('failed')
    else if (type === 'notLoaded') this.reset('stale')
    else if (type === 'idle' && this.activity !== 'failed') this.reset('idle')
  }

  server({ id, method, params, result }) {
    // The terminal can also open a temporary thread to generate a title.
    if (!method && this.opening.delete(id) && result?.thread) {
      if (result.thread.ephemeral) return
      this.thread = result.thread.id
      this.reset('idle')
      this.status(result.thread.status)
      return
    }
    if (!this.thread || params?.threadId !== this.thread) return
    if (requests.has(method)) this.pending.add(id)
    if (method === 'serverRequest/resolved') this.pending.delete(params.requestId)
    if (method === 'thread/status/changed') this.status(params.status)
    if (method === 'turn/started') this.reset('running')
    if (method === 'turn/completed') {
      this.reset(params.turn.status === 'failed' ? 'failed' : 'idle')
    }
    if (method === 'item/completed') {
      const { item } = params
      // An inline question can arrive while the turn is still running.
      if (item.type === 'agentMessage' && item.questions?.length) this.question = true
      if (item.type === 'userMessage') this.question = false
    }
  }
}
