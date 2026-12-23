import { Deck } from './deck.js'
import { profiles, slots, states } from './public/controls.js'

export class Companion {
  deck = new Deck()
  listeners = new Set()
  timer = null

  subscribe(send) {
    this.listeners.add(send)
    send(this.snapshot())
    return () => this.listeners.delete(send)
  }

  snapshot() {
    return { ...this.deck.snapshot(), playing: !!this.timer }
  }

  publish(action) {
    const snapshot = { ...this.snapshot(), action }
    for (const send of this.listeners) send(snapshot)
  }

  pause() {
    clearInterval(this.timer)
    this.timer = null
  }

  // A slot can be reassigned while another tab still has its old controls open.
  handle({ action, id, slot, provider, project, state, steps }) {
    const deck = this.deck
    const session = deck.sessions.get(slot)
    if (action === 'select' || action === 'remove') {
      if (!session || session.id !== id) return false
    }
    if (['setState', 'interrupt', 'effort'].includes(action)) {
      if (!deck.current || deck.current.id !== id) return false
    }

    switch (action) {
      case 'select':
        deck.select(slot)
        break
      case 'focus':
        deck.focusWaiting()
        break
      case 'profile':
        deck.cycleProfile()
        break
      case 'add':
        if (session || !slots.includes(slot)) return false
        if (!profiles.slice(1).includes(provider) || typeof project !== 'string' ||
            !project.trim() || project.length > 32) return false
        deck.add(provider, project.trim(), slot)
        break
      case 'remove':
        deck.remove(slot)
        if (!deck.current) this.pause()
        break
      case 'setState':
        if (typeof state !== 'string' || !Object.hasOwn(states, state)) return false
        this.pause()
        deck.setState(deck.selected, state)
        break
      case 'interrupt':
        if (deck.current.state === 'running') this.pause()
        deck.interrupt()
        break
      case 'effort':
        if (!Number.isSafeInteger(steps)) return false
        deck.adjustEffort(steps)
        break
      case 'play':
        if (!deck.current || this.timer) return false
        deck.advanceDemo()
        this.timer = setInterval(() => {
          deck.advanceDemo()
          this.publish()
        }, 2200)
        break
      case 'pause':
        this.pause()
        break
      case 'reset':
        this.pause()
        this.deck = new Deck()
        break
      default:
        return false
    }
    this.publish(action)
    return true
  }
}
