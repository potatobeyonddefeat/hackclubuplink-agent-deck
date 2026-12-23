import assert from 'node:assert/strict'
import test from 'node:test'
import { Companion } from '../companion.js'

const first = { pid: 110, tty: '/dev/ttys001' }
const second = { pid: 120, tty: '/dev/ttys002' }

function setup() {
  const calls = []
  const host = new Companion({ live: true, activate: target => calls.push(target) })
  const report = (launch, terminal, state = 'waiting', sequence = 1) =>
    host.report({ launch, sequence, terminal, state, project: 'shared', provider: 'Claude Code' })
  return { host, calls, report }
}

test('only an explicit key or Focus press raises a terminal, even in the same project', () => {
  const { host, calls, report } = setup()
  report('one', first)
  report('two', second)
  report('one', first, 'waiting', 2)
  assert.deepEqual(calls, [])
  host.handle({ action: 'focus' })
  host.handle({ action: 'focus' })
  const { id, slot } = host.deck.current
  host.handle({ action: 'select', id, slot })
  assert.deepEqual(calls, [second, first, first])
  assert.deepEqual(host.deck.waiting, ['A1', 'A2'])
  assert.doesNotMatch(JSON.stringify(host.snapshot()), /ttys|pid/)
})

test('stale or reassigned keys and invalid devices cannot redirect focus', () => {
  const { host, calls, report } = setup()
  report('one', first)
  const { id, slot } = host.deck.current
  host.launchers.expire(Date.now() + 9000)
  host.handle({ action: 'select', id, slot })
  host.handle({ action: 'focus' })
  report('one', first, 'exit', 2)
  report('two', second, 'idle')
  assert.equal(host.handle({ action: 'select', id, slot }), false)
  host.handle({ action: 'focus' })
  report('three', { pid: 1, tty: '/tmp/other' })
  host.handle({ action: 'focus' })
  assert.deepEqual(calls, [])
})

test('denied Automation access leaves the request selected and waiting', async () => {
  const { host, report } = setup()
  host.activate = async () => { throw new Error('denied') }
  report('one', first)
  host.handle({ action: 'focus' })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(host.deck.current.state, 'waiting')
  assert.match(host.deck.history[0].message, /Automation/)
})
