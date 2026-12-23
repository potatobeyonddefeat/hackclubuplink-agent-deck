import { slots } from './public/controls.js'
import { validTarget } from './terminal-focus.js'

const staleAfter = 8_000
const forgetAfter = 60_000
const validStates = ['idle', 'running', 'waiting', 'failed', 'menu', 'stale']

export class LiveSessions {
  active = new Map()
  ended = new Map()

  constructor(deck) {
    this.deck = deck
  }

  // Each launcher owns a new ID, even when resuming the same conversation.
  // Never apply an old heartbeat to a slot that has since been reused.
  receive({ launch, sequence, provider, project, state, slot, terminal }, now = Date.now()) {
    if (typeof launch !== 'string' || !/^[a-zA-Z0-9._:-]{1,160}$/.test(launch) ||
        !Number.isSafeInteger(sequence) || sequence < 1) return false
    const previous = this.ended.get(launch)
    if (previous && sequence <= previous.sequence) return false
    let record = this.active.get(launch)
    if (record && sequence <= record.sequence) return false
    if (state === 'exit') {
      this.remove(launch, now, Infinity)
      return true
    }
    if (!['Claude Code', 'Codex'].includes(provider) || !validStates.includes(state) ||
        typeof project !== 'string' || !project.trim() ||
        project.length > 48 || /[\/\\\x00-\x1f]/.test(project)) return false

    if (!record) {
      // After a restart a launcher can reclaim its previous key if still free.
      const key = slots.includes(slot) && !this.deck.sessions.has(slot) ? slot : this.deck.freeSlot
      if (!key) return false
      this.deck.add(provider, project, key)
      record = { slot: key, terminal: validTarget(terminal) ? terminal : undefined }
      this.ended.delete(launch)
      this.active.set(launch, record)
    }
    record.sequence = sequence
    record.seen = now
    this.deck.setState(record.slot, state)
    return true
  }

  terminalFor(slot) {
    for (const record of this.active.values()) {
      if (record.slot === slot && Date.now() - record.seen < staleAfter) return record.terminal
    }
  }

  remove(launch, now, sequence) {
    const record = this.active.get(launch)
    if (record) this.deck.remove(record.slot)
    this.active.delete(launch)
    this.ended.set(launch, { time: now, sequence })
  }

  expire(now = Date.now()) {
    for (const [id, record] of this.active) {
      const age = now - record.seen
      if (age >= forgetAfter) this.remove(id, now, record.sequence)
      else if (age >= staleAfter) this.deck.setState(record.slot, 'stale')
    }
    for (const [id, { time }] of this.ended) {
      if (now - time >= forgetAfter) this.ended.delete(id)
    }
  }
}
