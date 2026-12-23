import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { createCompanionServer } from '../server.js'
import { reportSession } from '../launcher.js'

async function listen(t) {
  const server = createCompanionServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.close()
    server.closeAllConnections()
  })
  return 'http://127.0.0.1:' + server.address().port
}

test('the command hook updates only the live stream and returns no instructions', { timeout: 5000 }, async t => {
  const url = await listen(t)
  const stream = await fetch(url + '/api/live/events')
  const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  async function snapshot() {
    while (!buffer.includes('\n\n')) buffer += (await reader.read()).value
    const end = buffer.indexOf('\n\n')
    const data = buffer.slice(6, end)
    buffer = buffer.slice(end + 2)
    return JSON.parse(data)
  }
  assert.equal((await snapshot()).sessions.length, 0)
  const child = spawn(process.execPath, [fileURLToPath(new URL('../hook.js', import.meta.url))], {
    env: { ...process.env, AGENT_DECK_PORT: new URL(url).port },
  })
  let output = ''
  child.stdout.on('data', chunk => { output += chunk })
  child.stdin.end(JSON.stringify({
    session_id: 'test-1', cwd: '/private/work/scratch', hook_event_name: 'UserPromptSubmit', prompt: 'private',
  }))
  const [code] = await once(child, 'close')
  assert.equal(code, 0)
  assert.equal(output, '')
  const data = await snapshot()
  assert.equal(data.sessions[0].project, 'scratch')
  assert.equal(data.sessions[0].state, 'running')
  assert.doesNotMatch(JSON.stringify(data), /private|test-1/)
  const simulation = await fetch(url + '/api/simulator/events')
  const first = await simulation.body.getReader().read()
  assert.doesNotMatch(new TextDecoder().decode(first.value), /scratch/)
})

test('hook endpoint rejects browser posts and oversized or malformed payloads', async t => {
  const url = await listen(t)
  async function post(body, headers = {}) {
    const response = await fetch(url + '/api/claude', {
      method: 'POST', body,
      headers: { 'content-type': 'application/json', 'x-agent-deck': 'claude', ...headers },
    })
    return response.status
  }
  assert.equal(await post('{}', { origin: 'https://example.org' }), 403)
  assert.equal(await post('{}', { origin: url }), 403)
  assert.equal(await post('{}', { 'x-agent-deck': '' }), 403)
  assert.equal(await post('{}', { 'content-type': 'text/plain' }), 415)
  assert.equal(await post('x'.repeat(4097)), 413)
  assert.equal(await post('{'), 400)
  assert.equal(await post('null'), 400)
})

test('live launchers share Focus and exit independently', async t => {
  const url = await listen(t)
  const port = new URL(url).port
  const claude = reportSession('Claude Code', port, 'east')
  const codex = reportSession('Codex', port, 'west')
  t.after(() => Promise.all([claude.close(), codex.close()]))
  async function snapshot() {
    const stream = await fetch(url + '/api/live/events')
    const reader = stream.body.getReader()
    const { value } = await reader.read()
    await reader.cancel()
    return JSON.parse(new TextDecoder().decode(value).slice(6))
  }
  await claude.update('waiting')
  await codex.update('waiting')
  for (const slot of ['A2', 'A1', 'A2', 'A1']) {
    await fetch(url + '/api/live/actions', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'focus' }),
    })
    const deck = await snapshot()
    assert.equal(deck.selected, slot)
    assert.deepEqual(deck.waiting, ['A1', 'A2'])
  }
  await codex.update('running')
  assert.deepEqual((await snapshot()).waiting, ['A1'])
  await codex.close()
  assert.deepEqual((await snapshot()).sessions.map(s => s.provider), ['Claude Code'])
  await claude.close()
  assert.deepEqual((await snapshot()).sessions, [])
})
