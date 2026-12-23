import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'

const files = new Map([
  ['/', 'text/html'],
  ['/app.js', 'text/javascript'],
  ['/deck.js', 'text/javascript'],
  ['/style.css', 'text/css'],
  ['/agent-deck.png', 'image/png'],
])

const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  if (!files.has(path)) return res.writeHead(404).end()
  try {
    const file = path === '/' ? '/index.html' : path
    const data = await readFile(new URL('./public' + file, import.meta.url))
    res.writeHead(200, { 'Content-Type': files.get(path), 'Cache-Control': 'no-cache' })
    res.end(data)
  } catch (error) {
    console.error(error)
    res.writeHead(500).end()
  }
})

server.listen(Number(process.env.PORT ?? 4173), '127.0.0.1', () => {
  console.log(`Agent Deck is running at http://127.0.0.1:${server.address().port}`)
})
