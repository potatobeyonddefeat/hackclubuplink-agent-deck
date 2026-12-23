import { randomUUID } from 'node:crypto'
import { clamp, efforts, profiles, slots, states } from './public/controls.js'

export class Deck {
  sessions = new Map()
  waiting = []
  selected = null
  profile = 'All'
  history = []
  demoStep = 0

  constructor({ demo = true } = {}) {
    this.demo = demo
    if (!demo) return
    this.add('Codex', 'web-client', 'A2')
    this.add('Claude Code', 'design-system', 'A3')
    this.setState('A3', 'completed')
    this.add('Claude Code', 'api-service', 'A1')
    this.setState('A1', 'waiting')
  }

  snapshot() {
    return {
      sessions: [...this.sessions.values()],
      selected: this.selected,
      waiting: this.waiting,
      focusQueue: this.focusQueue,
      profile: this.profile,
      history: this.history.map(({ time, message, session }) => ({
        time: time.getTime(), message, id: session?.id, slot: session?.slot, provider: session?.provider,
      })),
    }
  }

  get current() {
    return this.sessions.get(this.selected)
  }

  get freeSlot() {
    return slots.find(slot => !this.sessions.has(slot))
  }

  log(message, session = this.current) {
    this.history.unshift({ time: new Date(), message, session })
    if (this.history.length > 200) this.history.pop()
  }

  add(provider, project, slot = this.freeSlot) {
    if (!slots.includes(slot) || this.sessions.has(slot)) return
    const session = { id: randomUUID(), slot, provider, project, state: this.demo ? 'running' : 'idle' }
    if (this.demo) session.effort = 'Medium'
    this.sessions.set(slot, session)
    if (this.demo || !this.selected) this.selected = slot
    this.log('Session started', session)
  }

  remove(slot) {
    if (!this.sessions.delete(slot)) return
    this.waiting = this.waiting.filter(id => id !== slot)
    if (this.selected === slot) {
      this.selected = slots.find(id => this.sessions.has(id)) ?? null
    }
    this.log(`${slot} removed`, null)
  }

  select(slot) {
    if (!this.sessions.has(slot)) return
    this.selected = slot
    this.log('Session selected')
  }

  setState(slot, state) {
    const session = this.sessions.get(slot)
    if (!session || !Object.hasOwn(states, state) || session.state === state) return
    this.waiting = this.waiting.filter(id => id !== slot)
    if (state === 'waiting') this.waiting.push(slot)
    session.state = state
    this.log(state === 'waiting' && !this.demo ? 'Waiting for input' : states[state], session)
  }

  focusWaiting() {
    const queue = this.focusQueue
    if (!queue.length) {
      this.log('No sessions waiting in this profile', null)
      return false
    }
    const next = (queue.indexOf(this.selected) + 1) % queue.length
    this.select(queue[next])
    return true
  }

  get focusQueue() {
    return this.waiting.filter(id =>
      this.profile === 'All' || this.sessions.get(id).provider === this.profile
    )
  }

  cycleProfile() {
    this.profile = profiles[(profiles.indexOf(this.profile) + 1) % profiles.length]
    this.log(`Focus filter · ${this.profile}`, null)
  }

  interrupt() {
    if (this.current?.state !== 'running') return this.log('No running task selected')
    this.setState(this.selected, 'failed')
    this.log('Interrupted')
  }

  adjustEffort(steps) {
    if (!this.current) return
    const index = clamp(efforts.indexOf(this.current.effort) + steps, efforts.length - 1)
    if (efforts[index] === this.current.effort) return
    this.current.effort = efforts[index]
    this.log(`Effort · ${this.current.effort}`)
  }

  // Cycle through every occupied slot, including sessions added during playback.
  advanceDemo() {
    const active = slots.filter(id => this.sessions.has(id))
    if (!active.length) return
    const sequence = ['running', 'waiting', 'running', 'completed', 'running', 'failed']
    const index = this.demoStep % active.length
    const slot = active[index]
    const session = this.sessions.get(slot)
    const offset = Math.floor(this.demoStep / active.length) + index * 2
    let state = sequence[offset % sequence.length]
    if (state === session.state) state = sequence[(offset + 1) % sequence.length]
    this.setState(slot, state)
    this.demoStep++
  }
}
