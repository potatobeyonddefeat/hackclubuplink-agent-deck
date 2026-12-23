import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

// Some CLI dialogs change the process status without firing a hook. Read only
// the child we launched. Its waitingFor text can include private details.
export function watchDialogs(child, send, {
  directory = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'),
  menuVisible = () => false,
} = {}) {
  const file = join(directory, 'sessions', child.pid + '.json')
  let waitingId
  let menuId
  let timer
  let closed = false

  async function check() {
    try {
      const { pid, sessionId, status } = JSON.parse(await readFile(file, 'utf8'))
      if (closed || pid !== child.pid || !sessionId) return
      const waiting = status === 'waiting'
      const menu = menuVisible()
      if (menu !== (menuId === sessionId)) {
        const accepted = await send({ session_id: sessionId, hook_event_name: menu ? 'MenuOpen' : 'MenuClose' })
        if (accepted) menuId = menu ? sessionId : undefined
      }
      if (waiting && waitingId !== sessionId) {
        const accepted = await send({ session_id: sessionId, hook_event_name: 'DialogOpen' })
        // SessionStart can still be in flight on the first observation.
        if (accepted) waitingId = sessionId
      } else if (!waiting && waitingId === sessionId && (status === 'idle' || status === 'busy')) {
        const accepted = await send({ session_id: sessionId, hook_event_name: 'DialogClose' })
        if (accepted) waitingId = undefined
      }
    } catch {
      // The file is optional and may be mid-write. Never infer a dismissal.
    } finally {
      if (!closed) timer = setTimeout(check, 250).unref()
    }
  }

  child.once('close', () => {
    closed = true
    clearTimeout(timer)
  })
  check()
}
