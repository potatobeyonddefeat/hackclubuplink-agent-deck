import { autoDetect } from '@serialport/bindings-cpp'
import { SerialPortStream } from '@serialport/stream'
import { browseSessions } from './public/controls.js'

function summary(session) {
  const { id, slot, provider, project, state } = session
  return { id, slot, provider, project: project.replace(/[^ -~]/gu, '?').slice(0, 16), state }
}

// Keep the preview independent of the active Terminal tab.
export function connectDeck(port, live) {
  let current
  let ready = false
  let last
  let input = ''

  function display(refresh = false) {
    if (!ready) return
    const frame = JSON.stringify({
      preview: current?.slot ?? null,
      profile: live.deck.profile,
      sessions: Array.from(live.deck.sessions.values(), summary),
    })
    if (refresh || frame !== last) port.write(frame + '\n')
    last = frame
  }

  const unsubscribe = live.subscribe(({ sessions, selected, action }) => {
    if (action === 'focus' || action === 'select' || !sessions.includes(current)) {
      current = sessions.find(s => s.slot === selected)
    }
    display()
  })

  function command(line) {
    if (line === 'DECK 2') {
      ready = true
      return display(true)
    }
    if (!ready) return
    if (line === 'PROFILE') return live.handle({ action: 'profile' })
    if (line === 'FOCUS') return live.handle({ action: 'focus' })
    if (line.startsWith('PRESS ')) {
      const [, slot, id, extra] = line.split(' ')
      const session = live.deck.sessions.get(slot)
      if (extra === undefined && session && session.id === id && session.state !== 'stale') {
        live.handle({ action: 'select', id, slot })
      }
    } else if (current && (line === 'NEXT' || line === 'PREV')) {
      const step = line === 'NEXT' ? 1 : -1
      current = browseSessions(live.deck.sessions, current, step) ?? current
      display()
    }
  }

  port.on('data', chunk => {
    for (const char of chunk.toString('utf8')) {
      if (char === '\n') {
        if (input.length <= 64) command(input)
        input = ''
      } else if (input.length <= 64) input += char
    }
  })
  port.once('close', unsubscribe)
}

export function openDeck(path, live) {
  let port
  let retry
  let stopped = false
  let warning
  function warn(error) {
    if (error.message !== warning) console.warn('Agent Deck serial:', error.message)
    warning = error.message
  }

  function open() {
    port = new SerialPortStream({ binding: autoDetect(), path, baudRate: 115200, autoOpen: false })
    port.on('error', error => {
      warn(error)
      if (port.isOpen) port.close()
    })
    port.once('close', reconnect)
    port.open(error => {
      if (error) {
        warn(error)
        return reconnect()
      }
      if (stopped) return port.close()
      connectDeck(port, live)
      port.set({ dtr: true }, error => {
        if (error) warn(error)
      })
    })
  }

  function reconnect() {
    if (!stopped) retry = setTimeout(open, 2000)
  }

  console.log('Waiting for Agent Deck on ' + path)
  open()
  return () => {
    stopped = true
    clearTimeout(retry)
    if (port.isOpen) port.close()
  }
}
