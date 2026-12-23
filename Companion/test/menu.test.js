import test from 'node:test'
import assert from 'node:assert/strict'
import xterm from '@xterm/headless'
import { hasMenu } from '../terminal.js'

function terminal(t) {
  const screen = new xterm.Terminal({ rows: 22, cols: 110, allowProposedApi: true, scrollback: 0 })
  t.after(() => screen.dispose())
  return {
    visible: () => hasMenu(screen),
    write: data => new Promise(resolve => screen.write(data, resolve)),
  }
}

test('inline auto mode prompt stays visible above the regular input bar', async t => {
  const term = terminal(t)
  await term.write([
    '  Teach auto mode about your environment?',
    '',
    '  Auto mode works better when it knows your environment. Takes about a minute.',
    '',
    '  \x1b[95m❯\x1b[0m 1. Yes',
    '    2. Not now',
    "    3. Don't show again",
    '',
    '  enter to confirm · esc to ',
  ].join('\r\n'))
  assert.equal(term.visible(), false)
  await term.write('cancel\r\n─────────────────\r\n❯ \r\n─────────────────\r\n⏵⏵ auto mode on')
  assert.equal(term.visible(), true)
  await term.write('\x1b[5;1H\x1b[2K    1. Yes\x1b[6;1H  ❯ 2. Not now')
  assert.equal(term.visible(), true)
  await term.write('\x1b[H\x1b[J❯ \r\n─────────\r\n⏵⏵ auto mode on')
  assert.equal(term.visible(), false)
})

test('normal input and quoted keyboard instructions do not look like choices', async t => {
  const term = terminal(t)
  await term.write('❯ What are the controls?\r\nPress Enter to confirm and Esc to cancel.\r\n❯ ')
  assert.equal(term.visible(), false)
  await term.write('\x1b[H\x1b[J  enter to confirm · esc to cancel\r\n❯ ')
  assert.equal(term.visible(), false)
})

test('a different menu can use select and cancel instead of confirm', async t => {
  const term = terminal(t)
  await term.write('Theme\r\n❯ ✔ Dark mode\r\n    Light mode\r\n↑/↓ to navigate · Enter to select · Esc to cancel')
  assert.equal(term.visible(), true)
})
