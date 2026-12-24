export const states = {
  idle: 'Idle',
  stale: 'Stale',
  menu: 'Menu',
  running: 'Running',
  waiting: 'Waiting for approval',
  completed: 'Completed',
  failed: 'Failed',
}

export const efforts = ['Low', 'Medium', 'High']
export const profiles = ['All', 'Claude Code', 'Codex']
export const slots = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6']

export function browseSessions(sessions, current, steps) {
  if (!steps) return current
  // Start at the dial's last position even if that session just went stale.
  const direction = steps < 0 ? [...slots].reverse() : slots
  const start = direction.indexOf(current?.slot) + 1
  const order = direction.slice(start).concat(direction.slice(0, start))
  const active = order.map(slot => sessions.get(slot)).filter(s => s && s.state !== 'stale')
  if (!active.length) return
  return active[(Math.abs(steps) - 1) % active.length]
}

export function clamp(value, max) {
  return Math.max(0, Math.min(value, max))
}
