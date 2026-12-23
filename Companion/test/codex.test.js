import assert from 'node:assert/strict'
import test from 'node:test'
import { CodexSession } from '../codex-session.js'

function open(session, id, thread, method = 'thread/start') {
  session.client({ method, id })
  session.server({ id, result: { thread: { status: { type: 'idle' }, ...thread } } })
}

function setup() {
  const session = new CodexSession()
  open(session, 1, { id: 'main' })
  const send = (method, fields, id) => session.server({ method, id, params: { threadId: 'main', ...fields } })
  return { session, send }
}

test('a title thread cannot steal the key while Codex is asking a question', () => {
  const { session, send } = setup()
  assert.equal(session.state, 'idle')
  send('turn/started')
  assert.equal(session.state, 'running')
  open(session, 2, { id: 'title', ephemeral: true })
  send('turn/completed', { threadId: 'title', turn: { status: 'completed' } })
  assert.equal(session.state, 'running')
  send('item/completed', { item: { type: 'agentMessage', text: 'Ready?' } })
  assert.equal(session.state, 'running')
  send('item/completed', { item: { type: 'agentMessage', questions: [{ title: 'Color?' }] } })
  send('thread/status/changed', { status: { type: 'active', activeFlags: [] } })
  assert.equal(session.state, 'waiting')
  send('item/completed', { item: { type: 'userMessage' } })
  assert.equal(session.state, 'running')
  send('turn/completed', { turn: { status: 'completed' } })
  assert.equal(session.state, 'idle')
})

test('each approval stays pending until the server resolves its own request', () => {
  const { session, send } = setup()
  send('turn/started')
  send('item/commandExecution/requestApproval', {}, 11)
  send('item/tool/requestUserInput', {}, 12)
  send('serverRequest/resolved', { requestId: 11 })
  send('serverRequest/resolved', { requestId: 12, threadId: 'other' })
  assert.equal(session.state, 'waiting')
  send('serverRequest/resolved', { requestId: 12 })
  assert.equal(session.state, 'running')
  send('item/fileChange/requestApproval', {}, 13)
  send('turn/completed', { turn: { status: 'interrupted' } })
  assert.equal(session.state, 'idle')
})

test('a failed turn stays visible until new work starts', () => {
  const { session, send } = setup()
  send('turn/completed', { turn: { status: 'failed' } })
  send('thread/status/changed', { status: { type: 'idle' } })
  assert.equal(session.state, 'failed')
  send('turn/started')
  assert.equal(session.state, 'running')
})

test('resuming a thread replaces the old requests and respects active flags', () => {
  const { session, send } = setup()
  send('item/permissions/requestApproval', {}, 4)
  open(session, 3, { id: 'next', status: { type: 'active', activeFlags: ['waitingOnApproval'] } }, 'thread/resume')
  send('turn/completed', { turn: { status: 'completed' } })
  assert.equal(session.state, 'waiting')
  const change = activeFlags => send('thread/status/changed', { threadId: 'next', status: { type: 'active', activeFlags } })
  change([])
  assert.equal(session.state, 'running')
  change(['waitingOnUserInput'])
  assert.equal(session.state, 'waiting')
})
