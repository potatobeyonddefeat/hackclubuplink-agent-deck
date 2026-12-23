import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter, once } from 'node:events'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { watchDialogs } from '../claude-dialogs.js'

test('the launcher reports status changes without forwarding dialog text', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'deck-dialog-'))
  const child = Object.assign(new EventEmitter(), { pid: 42 })
  t.after(async () => {
    child.emit('close')
    await rm(directory, { recursive: true })
  })
  await mkdir(join(directory, 'sessions'))
  const file = join(directory, 'sessions', '42.json')
  const write = status => writeFile(file, JSON.stringify({
    pid: 42, sessionId: 'test', status, waitingFor: 'private question',
  }))

  let menu = false
  const events = []
  const signal = AbortSignal.timeout(4000)
  const next = () => once(child, 'reported', { signal })
  await write('waiting')
  const opened = next()
  watchDialogs(child, event => {
    events.push(event)
    child.emit('reported')
    return true
  }, { directory, menuVisible: () => menu })
  await opened
  await delay(350)
  await writeFile(file, '{')
  await delay(350)
  const closed = next()
  await write('idle')
  await closed
  // Some inline menus leave the process status at idle throughout.
  const visible = next()
  menu = true
  await visible
  const hidden = next()
  menu = false
  await hidden
  assert.deepEqual(events, [
    { session_id: 'test', hook_event_name: 'DialogOpen' },
    { session_id: 'test', hook_event_name: 'DialogClose' },
    { session_id: 'test', hook_event_name: 'DialogOpen' },
    { session_id: 'test', hook_event_name: 'DialogClose' },
  ])
})
