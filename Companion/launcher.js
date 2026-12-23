import { randomUUID } from 'node:crypto'
import { basename } from 'node:path'
import { terminalTarget } from './terminal-focus.js'

export function reportSession(provider, port, project = basename(process.cwd())) {
  const launch = randomUUID()
  const terminal = terminalTarget()
  let sequence = 0
  let slot
  let state
  let closed = false

  async function send() {
    const revision = ++sequence
    try {
      const result = await fetch(`http://127.0.0.1:${Number(port)}/api/launcher`, {
        method: 'POST',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json', 'X-Agent-Deck': 'launcher' },
        body: JSON.stringify({ launch, sequence: revision, provider, project: project.slice(0, 48), state, slot, terminal }),
        signal: AbortSignal.timeout(800),
      })
      if (result.ok && revision === sequence) slot = result.headers.get('x-deck-slot') ?? slot
    } catch {
      // Every heartbeat contains the full status, so the next one can re-register.
    }
  }

  const heartbeat = setInterval(() => {
    if (state) send()
  }, 2000).unref()

  return {
    update(next) {
      if (closed || state === next) return
      state = next
      return send()
    },
    close() {
      if (closed) return
      closed = true
      clearInterval(heartbeat)
      if (!state) return
      state = 'exit'
      return send()
    },
  }
}
