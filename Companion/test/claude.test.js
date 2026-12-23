import test from 'node:test'
import assert from 'node:assert/strict'
import { Companion } from '../companion.js'

function setup() {
  const host = new Companion({ live: true })
  const hook = (name, fields = {}) => host.hook({
    session_id: 'one',
    project: 'scratch',
    hook_event_name: name,
    ...fields,
  })
  return { host, hook, deck: host.deck }
}

test('a question pauses the turn, then Stop leaves the session idle until exit', () => {
  const { host, hook, deck } = setup()
  const states = []
  host.subscribe(snapshot => states.push(snapshot.sessions[0]?.state ?? 'empty'))
  hook('SessionStart')
  hook('UserPromptSubmit')
  hook('PreToolUse', { tool_name: 'AskUserQuestion', tool_use_id: 'choice' })
  assert.deepEqual(deck.waiting, ['A1'])
  hook('PostToolUse', { tool_use_id: 'choice' })
  hook('Stop')
  hook('SessionEnd')
  assert.deepEqual(states, ['empty', 'idle', 'running', 'waiting', 'running', 'idle', 'empty'])
  assert.deepEqual(deck.waiting, [])
  assert.equal(deck.selected, null)
  assert.equal(hook('PostToolUse', { tool_use_id: 'choice' }), false)
  assert.equal(deck.sessions.size, 0)
})

test('focus and unrelated tool results never clear pending requests', () => {
  const { host, hook, deck } = setup()
  hook('UserPromptSubmit')
  hook('PermissionRequest', { tool_use_id: 'first' })
  hook('PermissionRequest', { tool_use_id: 'second' })
  hook('Notification', { notification_type: 'permission_prompt' })
  hook('SessionStart', { session_id: 'two' })
  assert.equal(deck.selected, 'A1')
  host.handle({ action: 'focus' })
  hook('PostToolUse', { tool_use_id: 'first' })
  hook('PostToolUseFailure', { tool_use_id: 'other' })
  assert.equal(deck.current.state, 'waiting')
  hook('PostToolUseFailure', { tool_use_id: 'second' })
  assert.equal(deck.current.state, 'running')
  hook('StopFailure')
  assert.equal(deck.current.state, 'failed')
  hook('SessionEnd')
  assert.equal(deck.selected, 'A2')
  assert.equal(deck.current.state, 'idle')
})

test('a delayed idle notification does not request attention', () => {
  const { hook, deck } = setup()
  hook('SessionStart')
  hook('Notification', { notification_type: 'idle_prompt' })
  assert.deepEqual(deck.waiting, [])
  assert.equal(deck.current.state, 'idle')
})

test('live mode rejects demo actions and keeps hook details out of browser snapshots', () => {
  const { host, hook, deck } = setup()
  hook('UserPromptSubmit', { session_id: 'private-id', prompt: 'private-prompt', cwd: '/private/path' })
  hook('PermissionRequest', { session_id: 'private-id', tool_input: 'private-data', tool_use_id: 'private-tool' })
  const { id, slot } = deck.current
  for (const action of ['add', 'reset', 'play', 'setState', 'interrupt', 'remove', 'effort']) {
    assert.equal(host.handle({ action, slot, id, steps: 1, state: 'failed' }), false)
  }
  assert.equal(deck.current.state, 'waiting')
  assert.doesNotMatch(JSON.stringify(host.snapshot()), /private/)
})

test('invalid starts and overflow cannot displace existing sessions', () => {
  const { hook, deck } = setup()
  assert.equal(hook('SessionStart', { session_id: '' }), false)
  assert.equal(hook('SessionStart', { project: '/tmp/project' }), false)
  for (let i = 0; i < 6; i++) assert.ok(hook('SessionStart', { session_id: 'id' + i }))
  const first = deck.current
  assert.equal(hook('SessionStart'), false)
  assert.equal(deck.current, first)
})

test('opening a menu from idle adds one queue entry until dismissal', () => {
  const { hook, deck } = setup()
  hook('SessionStart')
  hook('DialogOpen')
  hook('Notification', { notification_type: 'agent_needs_input' })
  hook('DialogOpen')
  assert.equal(deck.current.state, 'waiting')
  assert.deepEqual(deck.waiting, ['A1'])
  hook('DialogClose')
  assert.equal(deck.current.state, 'idle')
  assert.deepEqual(deck.waiting, [])
  hook('SessionEnd')
  assert.equal(hook('DialogOpen'), false)
  assert.equal(deck.sessions.size, 0)
})

test('dialog dismissal preserves outstanding tool requests and turn progress', () => {
  const { hook, deck } = setup()
  hook('UserPromptSubmit')
  hook('PermissionRequest', { tool_use_id: 'edit' })
  hook('DialogOpen')
  hook('DialogClose')
  assert.equal(deck.current.state, 'waiting')
  hook('PostToolUse', { tool_use_id: 'edit' })
  assert.equal(deck.current.state, 'running')
  hook('DialogOpen')
  hook('Stop')
  assert.equal(deck.current.state, 'waiting')
  hook('DialogClose')
  assert.equal(deck.current.state, 'idle')
})

test('an input notice can come from an idle session without a tool call', () => {
  const { hook, deck } = setup()
  hook('SessionStart')
  hook('Notification', { notification_type: 'agent_needs_input' })
  assert.equal(deck.current.state, 'waiting')
  hook('Notification', { notification_type: 'agent_completed' })
  assert.equal(deck.current.state, 'idle')
  hook('Notification', { notification_type: 'elicitation_url_dialog' })
  assert.equal(deck.current.state, 'waiting')
  hook('Notification', { notification_type: 'elicitation_complete' })
  assert.equal(deck.current.state, 'idle')
})
