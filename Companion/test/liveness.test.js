import test from 'node:test'
import assert from 'node:assert/strict'
import { Companion } from '../companion.js'
import { ClaudeState } from '../claude-sessions.js'

function report(sequence, state = 'waiting', launch = 'first') {
  return { launch, sequence, state, provider: 'Claude Code', project: 'scratch' }
}

test('a late heartbeat restores the same slot without repeating events', () => {
  const { launchers, deck } = new Companion({ live: true })
  launchers.receive(report(1), 0)
  const id = deck.current.id
  const entries = deck.history.length
  launchers.receive(report(2), 2000)
  assert.equal(deck.history.length, entries)
  launchers.expire(9999)
  assert.deepEqual(deck.focusQueue, ['A1'])
  launchers.expire(10000)
  assert.equal(deck.current.state, 'stale')
  assert.deepEqual(deck.focusQueue, [])
  assert.equal(launchers.receive(report(1), 11000), false)
  assert.equal(deck.current.state, 'stale')
  launchers.receive(report(3), 12000)
  assert.equal(deck.current.id, id)
  assert.deepEqual(deck.focusQueue, ['A1'])
  launchers.expire(72000)
  assert.equal(deck.sessions.size, 0)
  assert.equal(launchers.receive(report(3), 73000), false)
  assert.equal(launchers.receive(report(4, 'idle'), 74000), true)
  assert.equal(deck.current.state, 'idle')
})

test('exit invalidates delayed updates without clearing another launcher', () => {
  const { launchers, deck } = new Companion({ live: true })
  launchers.receive(report(1))
  launchers.receive(report(3, 'exit'))
  launchers.receive(report(1, 'running', 'second'))
  assert.equal(launchers.receive(report(2)), false)
  assert.equal(deck.sessions.size, 1)
  assert.equal(deck.current.state, 'running')
  assert.equal(deck.selected, 'A1')
})

test('launchers recover their keys in reverse order after a companion restart', () => {
  const { launchers, deck } = new Companion({ live: true })
  launchers.receive({ ...report(12, 'waiting', 'second'), slot: 'A2' })
  launchers.receive({ ...report(10), slot: 'A1' })
  assert.equal(deck.selected, 'A2')
  deck.focusWaiting()
  assert.equal(deck.selected, 'A1')
  deck.focusWaiting()
  assert.equal(deck.selected, 'A2')
  assert.deepEqual(deck.focusQueue, ['A2', 'A1'])
})

test('a menu is only an idle hint and cannot resolve a hook request', () => {
  const session = new ClaudeState()
  const apply = hook_event_name => session.accept({ hook_event_name })
  apply('MenuOpen')
  assert.equal(session.state, 'menu')
  const host = new Companion({ live: true })
  host.report(report(1, session.state))
  assert.deepEqual(host.deck.focusQueue, [])
  apply('UserPromptSubmit')
  assert.equal(session.state, 'running')
  apply('PermissionRequest')
  apply('MenuClose')
  assert.equal(session.state, 'waiting')
  apply('StopFailure')
  apply('MenuOpen')
  assert.equal(session.state, 'failed')
})
