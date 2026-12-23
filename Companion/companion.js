import { Deck } from './deck.js'
import { LiveSessions } from './live-sessions.js'
import { ClaudeSessions } from './claude-sessions.js'
import { focusTerminal } from './terminal-focus.js'
import { profiles, slots } from './public/controls.js'

export class Companion {
  constructor({ live = false, activate = focusTerminal } = {}) {
    this.deck = new Deck({ demo: !live })
    if (live) {
      this.claude = new ClaudeSessions(this.deck)
      this.launchers = new LiveSessions(this.deck)
      this.activate = activate
    }
  }

  hook(event) {
    if (!this.claude?.accept(event)) return false
    this.publish()
    return true
  }

  report(event) {
    const before = this.deck.history[0]
    if (!this.launchers?.receive(event)) return false
    if (before !== this.deck.history[0]) this.publish()
    return true
  }

  expire() {
    const before = this.deck.history[0]
    this.launchers.expire()
    this.claude.expire()
    if (before !== this.deck.history[0]) this.publish()
  }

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

  async showTerminal() {
    const session = this.deck.current
    if (!this.launchers || !session || session.state === 'stale') return
    const target = this.launchers.terminalFor(session.slot)
    if (!target) {
      this.deck.log('Deck only · no Terminal tab', session)
      return
    }
    try {
      await this.activate(target)
    } catch {
      if (this.deck.current !== session) return
      this.deck.log('Could not focus Terminal · check Automation access', session)
      this.publish()
    }
  }

  // A slot can be reassigned while another tab still has its old controls open.
  handle({ action, id, slot, provider, project, state, steps }) {
    if (this.claude && !['select', 'focus', 'profile'].includes(action)) return false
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
        this.showTerminal()
        break
      case 'focus':
        if (deck.focusWaiting()) this.showTerminal()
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
        if (!['running', 'waiting', 'completed', 'failed'].includes(state)) return false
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
