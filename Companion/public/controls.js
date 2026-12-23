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

export function clamp(value, max) {
  return Math.max(0, Math.min(value, max))
}
