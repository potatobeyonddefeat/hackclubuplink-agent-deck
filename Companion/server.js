import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'
import { Companion } from './companion.js'
import { openDeck } from './serial.js'

const files = new Map([
  ['/', 'text/html'],
  ['/app.js', 'text/javascript'],
  ['/controls.js', 'text/javascript'],
  ['/style.css', 'text/css'],
  ['/agent-deck.png', 'image/png'],
])

async function readMessage(req, res) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    res.writeHead(415).end()
    return
  }
  let body = ''
  req.setEncoding('utf8')
  for await (const chunk of req) {
    body += chunk
    if (body.length > 4096) {
      res.writeHead(413).end()
      return
    }
  }
  try {
    const data = JSON.parse(body)
    if (data && typeof data === 'object' && !Array.isArray(data)) return data
  } catch {
    // Don't log request contents.
  }
  res.writeHead(400).end()
}

function stream(res, companion) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store',
  })
  const unsubscribe = companion.subscribe(snapshot => {
    res.write('data: ' + JSON.stringify(snapshot) + '\n\n')
  })
  const keepAlive = setInterval(() => res.write(': connected\n\n'), 15000)
  res.on('close', () => {
    clearInterval(keepAlive)
    unsubscribe()
  })
}

export function createCompanionServer(serialPath) {
  const simulator = new Companion()
  const live = new Companion({ live: true })
  const server = createServer(async (req, res) => {
    const { host, origin } = req.headers
    const port = req.socket.localPort
    if (![ `127.0.0.1:${port}`, `localhost:${port}` ].includes(host) ||
        (origin && origin !== 'http://' + host)) return res.writeHead(403).end()
    const path = req.url.split('?')[0]
    try {
      if (req.method === 'POST' && path === '/api/launcher') {
        if (origin || req.headers['x-agent-deck'] !== 'launcher') return res.writeHead(403).end()
        const event = await readMessage(req, res)
        if (!event) return
        if (!live.report(event)) return res.writeHead(409).end()
        const session = live.launchers.active.get(event.launch)
        if (session) res.setHeader('X-Deck-Slot', session.slot)
        return res.writeHead(204).end()
      }
      if (req.method === 'POST' && path === '/api/claude') {
        if (origin || req.headers['x-agent-deck'] !== 'claude') return res.writeHead(403).end()
        const event = await readMessage(req, res)
        if (event) res.writeHead(live.hook(event) ? 204 : 400).end()
        return
      }
      const [, mode, endpoint] = path.match(/^\/api\/(live|simulator)\/(events|actions)$/) ?? []
      const companion = mode === 'live' ? live : simulator
      if (req.method === 'GET' && endpoint === 'events') return stream(res, companion)
      if (req.method === 'POST' && endpoint === 'actions') {
        const data = await readMessage(req, res)
        if (data) res.writeHead(companion.handle(data) ? 204 : 409).end()
        return
      }
      if (req.method !== 'GET' || !files.has(path)) return res.writeHead(404).end()
      const file = path === '/' ? '/index.html' : path
      const data = await readFile(new URL('./public' + file, import.meta.url))
      res.writeHead(200, { 'Content-Type': files.get(path), 'Cache-Control': 'no-cache' })
      res.end(data)
    } catch (error) {
      if (req.aborted) return
      console.error(error.message)
      res.writeHead(500).end()
    }
  })
  const sweep = setInterval(() => live.expire(), 1000).unref()
  if (serialPath) server.once('listening', () => server.once('close', openDeck(serialPath, live)))
  server.on('close', () => {
    clearInterval(sweep)
    simulator.pause()
  })
  return server
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = createCompanionServer(process.env.DECK_PORT)
  server.listen(Number(process.env.PORT ?? 4173), '127.0.0.1', () => {
    console.log(`Agent Deck is running at http://127.0.0.1:${server.address().port}`)
  })
}
