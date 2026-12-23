import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rmdir } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createInterface } from 'node:readline'
import { WebSocketServer } from 'ws'
import { CodexSession } from './codex-session.js'
import { reportSession } from './launcher.js'

// Keep Codex's own terminal in charge of the conversation and every decision.
// One private socket joins its WebSocket transport to app-server's JSON lines.
const directory = await mkdtemp('/tmp/agent-deck-')
const path = directory + '/codex.sock'
const server = createServer()
const bridge = new WebSocketServer({ server })
const report = reportSession('Codex', process.env.PORT ?? 4173)
const session = new CodexSession()
let backend
let terminal

bridge.on('connection', socket => {
  if (backend) return socket.close()
  backend = spawn('codex', ['app-server', '--stdio'], { stdio: ['pipe', 'pipe', 'inherit'] })
  const lines = createInterface({ input: backend.stdout })
  socket.on('message', data => {
    const frame = data.toString()
    try {
      session.client(JSON.parse(frame))
    } catch {
      return socket.close(1007, 'Invalid client message')
    }
    if (!backend.stdin.write(frame.replace(/[\r\n]/g, ' ') + '\n')) socket.pause()
  })
  backend.stdin.on('drain', () => socket.resume())
  lines.on('line', line => {
    if (socket.readyState !== socket.OPEN) return
    try {
      session.server(JSON.parse(line))
      if (session.state) report.update(session.state)
    } catch {
      // A newer event format should never interrupt the terminal.
      report.update('stale')
    }
    socket.send(line)
  })
  socket.on('error', () => socket.terminate())
  socket.on('close', () => {
    report.close()
    backend.stdin.end()
  })
  backend.stdin.on('error', () => socket.terminate())
  backend.on('error', error => console.error(error.message))
  backend.once('close', () => {
    report.close()
    if (socket.readyState === socket.OPEN) {
      socket.terminate()
      terminal.kill()
    }
  })
})

function stop() {
  terminal?.kill()
  backend?.kill()
}

try {
  server.listen(path)
  await once(server, 'listening')
  terminal = spawn('codex', ['--remote', 'unix://' + path, ...process.argv.slice(2)], { stdio: 'inherit' })
  process.once('SIGTERM', stop)
  process.once('SIGHUP', stop)
  process.once('SIGINT', stop)
  const [code] = await once(terminal, 'close')
  process.exitCode = code ?? 1
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  for (const socket of bridge.clients) socket.terminate()
  bridge.close()
  server.close()
  backend?.kill()
  await report.close()
  await rmdir(directory).catch(() => {})
}
