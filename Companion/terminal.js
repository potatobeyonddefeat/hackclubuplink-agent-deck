import xterm from '@xterm/headless'
import pty from 'node-pty'

const footer = /\benter to (?:confirm|select|submit|continue|accept)\s*[·•|]\s*esc(?:ape)? to (?:cancel|skip|go back|close|dismiss)\b/i
const choice = /^[❯›➤▶]\s*\S/u

// A hint in the input bar or a mention of "Enter" in a reply isn't a menu.
export function hasMenu(screen) {
  const { active } = screen.buffer
  const lines = []
  for (let i = screen.rows - 1; i >= 0 && lines.length < 24; i--) {
    const line = active.getLine(active.baseY + i)?.translateToString(true).trim()
    if (line) lines.push(line.replace(/\s+/g, ' '))
  }
  const hint = lines.findIndex(line => footer.test(line))
  if (hint < 0 || hint > 6) return false
  const options = lines.slice(hint + 1)
  if (!options.some(line => choice.test(line))) return false
  return /↑.*↓/.test(lines[hint]) || options.some(line => /^\d+[.)]\s/.test(line))
}

export function launchTerminal(args, env) {
  const { stdin, stdout } = process
  const size = () => ({ cols: stdout.columns || 80, rows: stdout.rows || 24 })
  const child = pty.spawn('claude', args, { ...size(), name: env.TERM || 'xterm-256color', env })
  const screen = new xterm.Terminal({ ...size(), scrollback: 0, allowProposedApi: true })

  const resize = () => {
    const { cols, rows } = size()
    child.resize(cols, rows)
    screen.resize(cols, rows)
  }
  const forward = chunk => child.write(chunk)
  const wasRaw = stdin.isRaw
  stdin.setRawMode(true)
  stdin.on('data', forward)
  stdout.on('resize', resize)
  child.onData(data => {
    stdout.write(data)
    screen.write(data)
  })
  child.onExit(({ exitCode }) => {
    stdout.off('resize', resize)
    stdin.off('data', forward)
    stdin.setRawMode(wasRaw)
    stdin.pause()
    screen.dispose()
    process.exitCode = exitCode
  })
  return { child, menuVisible: () => hasMenu(screen) }
}
