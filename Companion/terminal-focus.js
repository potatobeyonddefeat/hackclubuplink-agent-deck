import { execFile, execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)
const script = fileURLToPath(new URL('./focus.applescript', import.meta.url))

export function terminalTarget() {
  if (process.platform !== 'darwin' || process.env.TERM_PROGRAM !== 'Apple_Terminal' ||
      !process.stdin.isTTY || process.env.TMUX || process.env.STY) return
  try {
    // The launcher owns the outer tty. Claude's child runs on a different pty.
    const tty = execFileSync('/usr/bin/tty', { stdio: [0, 'pipe', 'ignore'], encoding: 'utf8' }).trim()
    return { tty, pid: process.pid }
  } catch {
    return
  }
}

export function validTarget(target) {
  return typeof target?.tty === 'string' && /^\/dev\/ttys\d{3,5}$/.test(target.tty) &&
    Number.isSafeInteger(target.pid) && target.pid > 0
}

export async function focusTerminal({ tty, pid }) {
  // macOS can reuse the same device as soon as a tab closes.
  const { stdout } = await run('/bin/ps', ['-p', String(pid), '-o', 'tty='], { timeout: 1000 })
  if ('/dev/' + stdout.trim() !== tty) throw new Error('Terminal changed')
  await run('/usr/bin/osascript', [script, tty], { timeout: 8000 })
}
