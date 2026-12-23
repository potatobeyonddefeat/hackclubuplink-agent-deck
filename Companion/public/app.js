import { Deck, clamp, efforts, slots, states } from './deck.js'

const $ = selector => document.querySelector(selector)
const clock = new Intl.DateTimeFormat('en-GB', { timeStyle: 'medium' })
const shortState = state => state === 'waiting' ? 'Waiting' : states[state]
const shortName = session => session.provider === 'Claude Code' ? 'Claude' : 'Codex'

let deck = new Deck()
let demoTimer
let screenTimer
let historyIndex = 0
let recording = false
let targetSlot
let reviewedSession

function element(tag, text, className) {
  const node = document.createElement(tag)
  node.textContent = text
  if (className) node.className = className
  return node
}

function showScreen() {
  const screen = $('.display')
  const current = deck.current
  if (!deck.connected) return screen.replaceChildren(element('b', 'Disconnected'))
  if (recording) return screen.replaceChildren(element('b', 'Mic on'), 'SIMULATED')
  if (!current) return screen.replaceChildren(element('b', 'No sessions'))
  const status = element('span', shortState(current.state))
  status.dataset.state = current.state
  const other = [...deck.sessions.values()].find(s => s.provider !== current.provider)
  let secondary = other ? shortName(other) + '  ' + shortState(other.state) : current.slot
  if (deck.profile !== 'All') {
    secondary = deck.profile.split(' ')[0] + ' · ' + deck.focusQueue.length + ' waiting'
  } else if (deck.waiting.length > 1) {
    secondary = deck.waiting.length + ' waiting'
  }
  screen.replaceChildren(element('b', shortName(current)), status, element('small', secondary))
}

function flash(label, value) {
  if (!deck.connected || recording) return
  clearTimeout(screenTimer)
  $('.display').replaceChildren(element('b', label), element('span', value))
  screenTimer = setTimeout(showScreen, 1500)
}

function renderSessions() {
  $('#count').textContent = deck.sessions.size + ' / 6'
  $('#new').disabled = !deck.freeSlot
  $('#demo').disabled = !deck.current
  $('#demo span').textContent = demoTimer ? 'Pause demo' : 'Run demo'
  $('#demo use').setAttribute('href', demoTimer ? '#pause' : '#play')
  const list = $('#sessions')
  for (const slot of slots) {
    const session = deck.sessions.get(slot)
    let row = $('#row-' + slot)
    if (!session) {
      row?.remove()
      continue
    }
    if (!row) {
      row = element('button', '', 'session')
      row.id = 'row-' + slot
      const identity = element('span', '', 'identity')
      identity.append(element('b', session.provider), element('small', session.project))
      row.append(element('span', slot, 'slot'), identity, element('span', '', 'badge'))
      row.onclick = () => deck.selected === slot ? openLog(session) : selectSession(slot)
      const next = [...list.children].find(node => node.id > row.id)
      list.insertBefore(row, next ?? null)
    }
    row.setAttribute('aria-pressed', deck.selected === slot)
    row.title = deck.selected === slot ? 'Review ' + session.project : session.project + ' · ' + states[session.state]
    row.dataset.state = session.state
    row.lastChild.textContent = shortState(session.state)
  }
  if (!deck.current) list.replaceChildren(element('p', 'Press + or an empty key to add a session.'))
  else list.querySelector('p')?.remove()
  for (const button of $('#states').children) {
    button.disabled = !deck.current
    button.setAttribute('aria-pressed', button.dataset.state === deck.current?.state)
  }
}

function render() {
  clearTimeout(screenTimer)
  showScreen()
  renderSessions()
  document.body.classList.toggle('offline', !deck.connected)
  $('#connection span').textContent = deck.connected ? 'Connected' : 'Disconnected'
  $('#toggle-connection span').textContent = deck.connected ? 'Disconnect deck' : 'Reconnect deck'
  for (const control of document.querySelectorAll('.surface button, .surface input')) {
    control.disabled = !deck.connected
  }
  for (const slot of slots) {
    const button = $('#' + slot)
    const session = deck.connected && deck.sessions.get(slot)
    if (session) button.dataset.state = session.state
    else delete button.dataset.state
    button.setAttribute('aria-pressed', !!session && deck.selected === slot)
    const label = session ? session.project + ' · ' + states[session.state] : 'New session'
    button.setAttribute('aria-label', slot + ' · ' + label)
  }
  $('#effort').style.setProperty('--angle', ((efforts.indexOf(deck.current?.effort ?? 'Medium') - 1) * 70) + 'deg')
  $('#scroll').style.setProperty('--angle', -historyIndex * 25 + 'deg')
  renderFader('volume')
  renderFader('brightness')
  showActivity()
  if ($('#log').open) renderLog()
}

function showActivity() {
  const entry = deck.history[historyIndex]
  $('footer time').textContent = clock.format(entry.time)
  const prefix = entry.session ? entry.session.slot + ' · ' + entry.session.provider + ' — ' : ''
  $('#latest').textContent = prefix + entry.message
}

function renderFader(id) {
  const control = $('#' + id)
  control.querySelector('input').value = deck[id]
  control.style.setProperty('--level', (100 - deck[id]) + '%')
  $('#' + id + '-value').value = deck[id] + '%'
}

function selectSession(slot) {
  deck.select(slot)
  showSelection()
}

function showSelection() {
  historyIndex = 0
  render()
  const session = deck.current
  if (deck.connected && !recording) {
    $('.display small').textContent = session.slot + ' · ' + session.project
    screenTimer = setTimeout(showScreen, 1800)
  }
}

function renderLog() {
  const session = reviewedSession
  $('#log-title').textContent = session ? session.slot + ' · ' + session.provider : 'Activity'
  $('#details').hidden = !session
  if (session) $('#details').textContent = [session.project, states[session.state], session.effort + ' effort'].join(' · ')
  $('#remove').hidden = !session
  const items = deck.history.filter(event => !session || event.session === session).map(event => {
    const row = element('li', '')
    const prefix = !session && event.session ? event.session.slot + ' · ' : ''
    row.append(element('time', clock.format(event.time)), element('span', prefix + event.message))
    return row
  })
  $('#log ol').replaceChildren(...items)
}

function openLog(session) {
  reviewedSession = session
  renderLog()
  $('#log').showModal()
}

function newSession(slot = deck.freeSlot) {
  if (!slot) return flash('Deck full', '6 / 6')
  targetSlot = slot
  $('#editor-title').textContent = 'New session · ' + slot
  $('#create').reset()
  $('#editor').showModal()
  $('#create input').focus()
}

$('#create').onsubmit = event => {
  event.preventDefault()
  const data = new FormData(event.target)
  deck.add(data.get('provider'), data.get('project').trim(), targetSlot)
  $('#editor').close()
  showSelection()
}

$('#remove').onclick = () => {
  deck.remove(reviewedSession.slot)
  $('#log').close()
  historyIndex = 0
  if (!deck.current) pauseDemo()
  render()
}

function pauseDemo() {
  clearInterval(demoTimer)
  demoTimer = null
}

$('#demo').onclick = () => {
  if (demoTimer) pauseDemo()
  else {
    historyIndex = 0
    deck.advanceDemo()
    demoTimer = setInterval(() => {
      deck.advanceDemo()
      render()
    }, 2200)
  }
  render()
}

$('#reset').onclick = () => {
  pauseDemo()
  deck = new Deck()
  historyIndex = 0
  recording = false
  $('#sessions').replaceChildren()
  render()
}

$('#toggle-connection').onclick = () => {
  $('#connection-menu').hidePopover()
  recording = false
  historyIndex = 0
  deck.connected = !deck.connected
  deck.log(deck.connected ? 'Deck connected' : 'Deck disconnected', null)
  render()
}

$('#activity-log').onclick = () => openLog()
$('#help').onclick = () => $('#guide').showModal()
$('#new').onclick = () => newSession()

for (const state of Object.keys(states)) {
  const button = element('button', '', 'outline')
  button.dataset.state = state
  button.title = states[state]
  button.innerHTML = '<svg><use href="#' + state + '"/></svg>' + shortState(state)
  button.onclick = () => {
    pauseDemo()
    deck.setState(deck.selected, state)
    historyIndex = 0
    render()
  }
  $('#states').append(button)
}

const commands = [
  ['new-session', 'New session', () => newSession()],
  ['mic', 'Hold to talk', () => setMic(!recording)],
  ['stop', 'Interrupt', () => {
    if (deck.current?.state === 'running') pauseDemo()
    deck.interrupt()
    historyIndex = 0
    render()
  }],
  ['focus', 'Focus waiting', () => {
    if (deck.focusWaiting()) return showSelection()
    historyIndex = 0
    render()
    flash('None waiting', deck.profile)
  }],
  ['review', 'Review session', () => openLog(deck.current)],
  ['profile', 'Focus filter', () => {
    deck.cycleProfile()
    historyIndex = 0
    render()
    flash('Filter', deck.profile)
  }],
]

function setMic(on) {
  if (recording === on) return
  recording = on
  deck.log(on ? 'Simulated microphone on' : 'Simulated microphone off')
  historyIndex = 0
  render()
}

function hint(control, label) {
  const tip = $('#hint')
  const box = control.getBoundingClientRect()
  const parent = $('.device').getBoundingClientRect()
  tip.textContent = label
  tip.hidden = false
  const center = box.left - parent.left + box.width / 2
  const half = tip.offsetWidth / 2
  tip.style.left = clamp(center - half, parent.width - tip.offsetWidth) + half + 'px'
  tip.style.top = box.top - parent.top + 'px'
}

function bindHint(control, label) {
  const show = () => hint(control, label())
  const hide = () => { $('#hint').hidden = true }
  control.onpointerenter = event => { if (event.pointerType === 'mouse') show() }
  control.onpointerleave = hide
  control.onblur = hide
  control.onfocus = () => { if (control.matches(':focus-visible')) show() }
}

function placeCap(node, x, y, w, h) {
  node.style.setProperty('--x', x)
  node.style.setProperty('--y', y)
  node.style.setProperty('--w', w)
  node.style.setProperty('--h', h)
}

// The perspective makes the front row slightly wider than the back row.
const rows = [
  [337, 132, [228, 382, 537, 696, 844]],
  [469, 134, [225, 381, 537, 696, 846]],
  [603, 141, [221, 380, 537, 697, 850]],
]

rows.forEach(([y, height, edges], row) => {
  for (let col = 0; col < 4; col++) {
    const button = element('button', '', 'key')
    const index = row * 2 + col % 2
    const x = edges[col]
    placeCap(button, x, y, edges[col + 1] - x - 2, height)
    if (col < 2) {
      const slot = slots[index]
      button.id = slot
      button.append(element('span', slot, 'cap'))
      button.onclick = () => {
        if (deck.sessions.has(slot)) selectSession(slot)
        else newSession(slot)
      }
    } else {
      const [id, label, action] = commands[index]
      button.id = id
      button.setAttribute('aria-label', label)
      button.onclick = event => {
        if (id !== 'mic' || event.detail === 0) action()
      }
      const guide = element('div', '')
      const icon = element('span', '', 'guide-icon')
      placeCap(icon, x, y, 150, 130)
      guide.append(icon, label)
      $('.guide-keys').append(guide)
    }
    bindHint(button, () => button.getAttribute('aria-label'))
    $('.keys').append(button)
  }
})

$('#mic').onpointerdown = event => {
  if (event.button !== 0) return
  $('#mic').setPointerCapture(event.pointerId)
  setMic(true)
}
$('#mic').onlostpointercapture = () => setMic(false)
window.addEventListener('blur', () => setMic(false))

document.addEventListener('keydown', event => {
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || $('dialog[open]')) return
  if (event.key === '?') $('#guide').showModal()
  if (deck.connected && /^[1-6]$/.test(event.key)) $('#A' + event.key).click()
})

function turnDial(id, steps) {
  if (id === 'effort') {
    if (!deck.current) return
    deck.adjustEffort(steps)
    historyIndex = 0
    render()
    flash('Effort', deck.current.effort)
  } else {
    historyIndex = clamp(historyIndex - steps, deck.history.length - 1)
    render()
    const { session, message } = deck.history[historyIndex]
    flash(session?.slot ?? 'Log', message.slice(0, 23))
  }
}

for (const id of ['effort', 'scroll']) {
  const dial = $('#' + id)
  bindHint(dial, () => id === 'effort' ? 'Adjust effort' : 'Scroll activity')
  let origin
  let moved = false
  dial.onpointerdown = event => {
    if (event.button !== 0) return
    dial.setPointerCapture(event.pointerId)
    origin = event.clientX - event.clientY
    moved = false
  }
  dial.onpointermove = event => {
    if (!dial.hasPointerCapture(event.pointerId)) return
    const steps = Math.trunc((event.clientX - event.clientY - origin) / 18)
    if (!steps) return
    origin += steps * 18
    moved = true
    turnDial(id, steps)
  }
  dial.onclick = event => {
    if (event.detail && moved) return
    if (id === 'effort') turnDial(id, deck.current?.effort === 'High' ? -2 : 1)
    else turnDial(id, historyIndex)
  }
  dial.onwheel = event => {
    event.preventDefault()
    turnDial(id, -Math.sign(event.deltaY))
  }
  dial.onkeydown = event => {
    if (!event.key.startsWith('Arrow')) return
    event.preventDefault()
    turnDial(id, ['ArrowUp', 'ArrowRight'].includes(event.key) ? 1 : -1)
  }
}

for (const id of ['volume', 'brightness']) {
  const fader = $('#' + id)
  const label = () => fader.querySelector('input').getAttribute('aria-label') + ' · ' + deck[id] + '%'
  bindHint(fader, label)
  fader.oninput = event => {
    deck[id] = event.target.valueAsNumber
    renderFader(id)
    hint(fader, label())
    flash(event.target.getAttribute('aria-label'), deck[id] + '%')
  }
}

render()
