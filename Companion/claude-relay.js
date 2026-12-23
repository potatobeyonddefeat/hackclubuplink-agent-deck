import { once } from 'node:events'
import { mkdtemp, rmdir } from 'node:fs/promises'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { ClaudeState } from './claude-sessions.js'
import { reportSession } from './launcher.js'

// Hooks reach the launcher even while the companion is restarting. Use a
// private socket per process so concurrent sessions never share events.
export async function claudeRelay(port) {
  const directory = await mkdtemp('/tmp/agent-deck-')
  const socket = join(directory, 'hooks')
  let current
  function accept(event) {
    const { session_id: id, hook_event_name: name, project } = event
    if (!id) return false
    if (current?.id !== id) {
      if (name !== 'SessionStart' && name !== 'UserPromptSubmit') return false
      current?.report.close()
      current = { id, status: new ClaudeState(), report: reportSession('Claude Code', port, project) }
    }
    if (name === 'SessionEnd') {
      current.report.close()
      current = null
      return true
    }
    if (!current.status.accept(event)) return false
    current.report.update(current.status.state)
    return true
  }

  const server = createServer(client => {
    client.on('error', () => {})
    client.setTimeout(1000, () => client.destroy())
    let data = ''
    client.setEncoding('utf8')
    client.on('data', chunk => {
      data += chunk
      if (data.length > 4096) client.destroy()
    })
    client.on('end', () => {
      try { accept(JSON.parse(data)) } catch { /* Incomplete hook */ }
    })
  })
  server.listen(socket)
  await once(server, 'listening')
  return {
    socket, accept,
    async close() {
      server.close()
      await current?.report.close()
      await rmdir(directory).catch(() => {})
    },
  }
}
