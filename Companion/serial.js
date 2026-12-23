import { autoDetect } from '@serialport/bindings-cpp'
import { SerialPortStream } from '@serialport/stream'
import { slots } from './public/controls.js'

// The encoder previews one key at a time. Only the button raises a tab.
export function connectDeck(port, live) {
  let current
  let ready = false
  let last
  let input = ''

  function display(refresh = false) {
    if (!ready) return
    const frame = JSON.stringify(current ? {
      id: current.id, slot: current.slot, provider: current.provider,
      project: current.project.replace(/[^ -~]/gu, '?').slice(0, 16), state: current.state,
    } : null)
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
    if (line === 'DECK 1') {
      ready = true
      return display(true)
    }
    if (!ready || !current) return
    if (line === 'NEXT' || line === 'PREV') {
      const keys = slots.filter(key => live.deck.sessions.has(key))
      const step = line === 'NEXT' ? 1 : -1
      const index = (keys.indexOf(current.slot) + step + keys.length) % keys.length
      current = live.deck.sessions.get(keys[index])
      display()
    } else if (line === 'PRESS ' + current.id && current.state !== 'stale') {
      live.handle({ action: 'select', id: current.id, slot: current.slot })
    }
  }

  port.on('data', chunk => {
    for (const char of chunk.toString('utf8')) {
      if (char === '\n') {
        command(input)
        input = ''
      } else if (input.length < 64) input += char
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
