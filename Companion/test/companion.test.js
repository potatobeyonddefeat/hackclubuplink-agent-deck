import test from 'node:test'
import assert from 'node:assert/strict'
import { Companion } from '../companion.js'

test('subscribers share selection and a new connection receives the current snapshot', () => {
  const host = new Companion()
  const snapshots = []
  const close = host.subscribe(data => snapshots.push(data))
  const second = snapshots[0].sessions.find(s => s.slot === 'A2')
  host.handle({ action: 'select', id: second.id, slot: 'A2' })
  assert.equal(snapshots.at(-1).selected, 'A2')
  close()
  host.handle({ action: 'setState', id: second.id, state: 'waiting' })
  assert.equal(snapshots.length, 2)
  host.subscribe(data => assert.deepEqual(data.waiting, ['A1', 'A2']))
})

test('reset invalidates actions destined for the previous occupant of a key', () => {
  const host = new Companion()
  const stale = host.deck.current
  host.handle({ action: 'reset' })
  for (const action of ['select', 'remove', 'setState', 'interrupt', 'effort']) {
    assert.equal(host.handle({ action, slot: stale.slot, id: stale.id, state: 'failed', steps: 1 }), false)
  }
  assert.equal(host.deck.current.state, 'waiting')
})

test('actions reject unknown providers, slots and states', () => {
  const host = new Companion()
  const add = { action: 'add', provider: 'Claude Code', slot: 'A4', project: 'scratch' }
  assert.equal(host.handle({ ...add, slot: 'A7' }), false)
  assert.equal(host.handle({ ...add, provider: 'All' }), false)
  assert.equal(host.handle({ ...add, project: ' ' }), false)
  assert.equal(host.handle({ action: 'setState', id: host.deck.current.id, state: 'bogus' }), false)
  assert.equal(host.deck.sessions.size, 3)
})
