import test from 'node:test'
import assert from 'node:assert/strict'
import { Deck } from '../deck.js'
import { slots } from '../public/controls.js'

test('focus cycles through waiting sessions without resolving them', () => {
  const deck = new Deck()
  deck.setState('A3', 'waiting')
  deck.setState('A2', 'waiting')
  deck.setState('A3', 'waiting')
  assert.equal(deck.selected, 'A1')
  deck.focusWaiting()
  assert.equal(deck.selected, 'A3')
  deck.focusWaiting()
  assert.equal(deck.selected, 'A2')
  assert.deepEqual(deck.waiting, ['A1', 'A3', 'A2'])

  deck.setState('A1', 'completed')
  deck.focusWaiting()
  assert.equal(deck.selected, 'A3')
  deck.setState('A3', 'failed')
  deck.focusWaiting()
  assert.equal(deck.selected, 'A2')
})

test('the focus filter skips other providers without clearing their requests', () => {
  const deck = new Deck()
  deck.setState('A2', 'waiting')
  deck.cycleProfile()
  deck.focusWaiting()
  assert.equal(deck.selected, 'A1')
  deck.cycleProfile()
  deck.focusWaiting()
  assert.equal(deck.selected, 'A2')
  assert.deepEqual(deck.waiting, ['A1', 'A2'])
})

test('interrupt only affects a selected running session', () => {
  const deck = new Deck()
  deck.interrupt()
  assert.equal(deck.current.state, 'waiting')
  assert.equal(deck.sessions.get('A2').state, 'running')
  deck.select('A2')
  deck.interrupt()
  assert.equal(deck.current.state, 'failed')
  assert.equal(deck.sessions.get('A1').state, 'waiting')
})

test('a reused key gets a fresh session and no pending requests', () => {
  const deck = new Deck()
  const original = deck.current
  deck.remove('A1')
  deck.add('Codex', 'server')
  assert.equal(deck.selected, 'A1')
  assert.notEqual(deck.current, original)
  assert.deepEqual(deck.waiting, [])
  for (const slot of slots) deck.add('Codex', 'web', slot)
  assert.equal(deck.sessions.size, 6)
  assert.equal(deck.current.slot, 'A6')
  assert.equal(deck.sessions.get('A1').project, 'server')
})

test('demo covers every state and keeps the selected session in place', () => {
  const deck = new Deck()
  deck.select('A3')
  const seen = new Set()
  for (let i = 0; i < 18; i++) {
    deck.advanceDemo()
    seen.add(deck.current.state)
    assert.equal(deck.selected, 'A3')
  }
  assert.deepEqual(seen, new Set(['running', 'waiting', 'completed', 'failed']))
})

test('focus reports an empty filter even when another provider needs input', () => {
  const deck = new Deck()
  deck.cycleProfile()
  deck.cycleProfile()
  assert.equal(deck.focusQueue.length, 0)
  assert.equal(deck.focusWaiting(), false)
  assert.equal(deck.selected, 'A1')
  deck.cycleProfile()
  assert.equal(deck.focusWaiting(), true)
})

test('effort changes stay with the selected session and stop at either end', () => {
  const deck = new Deck()
  deck.adjustEffort(10)
  assert.equal(deck.current.effort, 'High')
  deck.select('A2')
  assert.equal(deck.current.effort, 'Medium')
  deck.adjustEffort(-10)
  assert.equal(deck.current.effort, 'Low')
  deck.select('A1')
  assert.equal(deck.current.effort, 'High')
})
