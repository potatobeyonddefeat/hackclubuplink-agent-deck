import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import test from 'node:test'
import { Companion } from '../companion.js'
import { connectDeck } from '../serial.js'

function setup() {
  const raised = []
  const live = new Companion({ live: true, activate: target => raised.push(target.pid) })
  const port = new EventEmitter()
  const frames = []
  port.write = line => frames.push(JSON.parse(line))
  connectDeck(port, live)
  function report(pid, state, sequence = 1) {
    live.report({
      launch: 'test-' + pid, sequence, provider: 'Claude Code', project: 'scratch', state,
      terminal: { tty: '/dev/ttys00' + pid, pid },
    })
  }
  return { live, report, raised, frames, send: text => port.emit('data', Buffer.from(text)) }
}

test('the board gets one live key and must identify itself before receiving updates', () => {
  const { report, frames, send } = setup()
  report(1, 'running')
  send('DECK ')
  assert.equal(frames.length, 0)
  send('1\n')
  report(1, 'waiting', 2)
  send('DECK 1\n')
  assert.deepEqual(frames.map(f => f.state), ['running', 'waiting', 'waiting'])
  assert.deepEqual(Object.keys(frames[0]).sort(), ['id', 'project', 'provider', 'slot', 'state'])
  report(1, 'exit', 3)
  assert.equal(frames.at(-1), null)
})

test('turning previews a key and pressing raises only the displayed session', () => {
  const { live, report, frames, send, raised } = setup()
  report(1, 'waiting')
  report(2, 'waiting')
  send('DECK 1\nNEXT\n')
  const second = frames.at(-1)
  assert.equal(second.slot, 'A2')
  assert.equal(live.deck.selected, 'A1')
  assert.deepEqual(raised, [])
  send('PRESS ' + second.id + '\n')
  assert.deepEqual(raised, [2])
  assert.deepEqual(live.deck.waiting, ['A1', 'A2'])
  send('PREV\n')
  assert.equal(frames.at(-1).slot, 'A1')
  send('PRESS ' + second.id + '\n')
  assert.deepEqual(raised, [2])
})

test('a late press cannot target a stale or replaced session', () => {
  const { report, frames, send, raised } = setup()
  report(1, 'waiting')
  send('DECK 1\n')
  const press = 'PRESS ' + frames.at(-1).id + '\n'
  report(1, 'stale', 2)
  send(press)
  report(1, 'exit', 3)
  report(2, 'running')
  send(press)
  assert.deepEqual(raised, [])
})

test('browsing skips stale keys in both directions without changing focus', () => {
  const { report, frames, raised, send } = setup()
  report(1, 'running')
  report(2, 'stale')
  report(3, 'waiting')
  send('DECK 2\nNEXT\nNEXT\nPREV\n')
  assert.deepEqual(frames.map(f => f.preview), ['A1', 'A3', 'A1', 'A3'])
  report(2, 'running', 2)
  report(3, 'stale', 2)
  send('PREV\n')
  assert.equal(frames.at(-1).preview, 'A2')
  assert.deepEqual(raised, [])
})

test('the full deck receives all six slots and can focus a key outside the preview', () => {
  const { live, report, frames, raised, send } = setup()
  for (let pid = 1; pid <= 6; pid++) report(pid, pid % 2 ? 'waiting' : 'running')
  send('DEC')
  send('K 2\nPREV\n')
  const { preview, sessions } = frames.at(-1)
  assert.equal(preview, 'A6')
  assert.equal(sessions.length, 6)
  assert.deepEqual(raised, [])
  send('PRESS A4 ' + sessions[3].id + '\n')
  assert.deepEqual(raised, [4])
  assert.equal(live.deck.selected, 'A4')
  assert.equal(frames.at(-1).preview, 'A4')
  send('FOCUS\nFOCUS\n')
  assert.deepEqual(raised, [4, 1, 3])
  send('PROFILE\nPROFILE\nFOCUS\n')
  assert.equal(frames.at(-1).profile, 'Codex')
  assert.deepEqual(raised, [4, 1, 3])
})

test('the full deck rejects wrong, stale and reassigned slots and clears the last key', () => {
  const { report, frames, send, raised } = setup()
  send('DECK 2\n')
  report(1, 'running')
  const id = frames.at(-1).sessions[0].id
  send('PRESS A2 ' + id + '\nPRESS ' + id + '\n')
  report(1, 'stale', 2)
  send('PRESS A1 ' + id + '\n')
  report(1, 'exit', 3)
  assert.deepEqual(frames.at(-1), { preview: null, profile: 'All', sessions: [] })
  report(2, 'waiting')
  send('PRESS A1 ' + id + '\n')
  assert.deepEqual(raised, [])
})
