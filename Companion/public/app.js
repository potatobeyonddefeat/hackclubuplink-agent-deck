import { browseSessions, clamp, efforts, slots, states } from './controls.js'

const $ = selector => document.querySelector(selector)
const live = new URLSearchParams(location.search).get('mode') !== 'simulator'
const mode = live ? 'live' : 'simulator'
document.title = 'Agent Deck · ' + (live ? 'Live' : 'Simulator')
$('#' + mode + '-mode').setAttribute('aria-current', 'page')
$('#new').hidden = $('.simulation').hidden = $('#sim-guide').hidden = live
$('#recent').hidden = $('#live-guide').hidden = !live
const clock = new Intl.DateTimeFormat('en-GB', { timeStyle: 'medium' })
const shortState = state => state === 'waiting' ? 'Waiting' : states[state]
function stateLabel(state) {
  if (state === 'menu') return 'Possible input menu'
  if (state === 'stale') return 'Stale · connection lost'
  return live && state === 'waiting' ? 'Waiting for input' : states[state]
}
const shortName = session => session.provider === 'Claude Code' ? 'Claude' : 'Codex'

const faders = { volume: 65, brightness: 50 }
let deck = { sessions: new Map(), waiting: [], history: [] }
let online = false
let pluggedIn = true
let screenTimer
let historyIndex = 0
let recording = false
let targetSlot
let reviewedSession
let previewId

function element(tag, text, className) {
  const node = document.createElement(tag)
  node.textContent = text
  if (className) node.className = className
  return node
}

function connected() {
  return online && pluggedIn
}

async function send(action, fields = {}) {
  if (!online) return
  try {
    const response = await fetch('/api/' + mode + '/actions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...fields }),
    })
    if (!response.ok) flash('Unavailable', 'Check selection')
  } catch {
    flash('Offline', 'Retry later')
  }
}

function receive(data) {
  const previous = deck.current?.id
  const sessions = new Map(data.sessions.map(session => [session.slot, session]))
  deck = {
    ...data, sessions,
    current: sessions.get(data.selected),
    freeSlot: slots.find(slot => !sessions.has(slot)),
  }
  historyIndex = 0
  if (data.action === 'select' || data.action === 'focus') previewId = null
  if ($('#log').open && reviewedSession) {
    reviewedSession = data.sessions.find(s => s.id === reviewedSession.id)
    if (!reviewedSession) $('#log').close()
  }
  render()
  if (!connected() || recording) return
  if (!live && previous && deck.current && previous !== deck.current.id) {
    $('.display small').textContent = deck.selected + ' · ' + deck.current.project
    screenTimer = setTimeout(showScreen, 1800)
  }
  if (data.action === 'effort') flash('Effort', deck.current.effort)
  if (data.action === 'profile') flash('Filter', deck.profile)
  if (data.action === 'focus' && !deck.focusQueue.length) flash('None waiting', deck.profile)
}

function previewSession() {
  if (previewId) return [...deck.sessions.values()].find(s => s.id === previewId && s.state !== 'stale')
}

function showScreen() {
  const screen = $('.display')
  const current = previewSession() ?? deck.current
  if (!connected()) return screen.replaceChildren(element('b', 'Disconnected'))
  if (recording) return screen.replaceChildren(element('b', 'Mic on'), 'SIMULATED')
  if (!current) return screen.replaceChildren(element('b', 'No sessions'))
  if (previewId && !previewSession()) return screen.replaceChildren(element('b', 'Preview ended'))
  const status = element('span', shortState(current.state))
  status.dataset.state = current.state
  const other = [...deck.sessions.values()].find(s => s.provider !== current.provider)
  let secondary = other ? shortName(other) + '  ' + shortState(other.state) : current.slot
  if (live) {
    secondary = current.slot + ' · ' + current.project
  } else if (deck.profile !== 'All') {
    secondary = deck.profile.split(' ')[0] + ' · ' + deck.focusQueue.length + ' waiting'
  } else if (deck.waiting.length > 1) {
    secondary = deck.waiting.length + ' waiting'
  }
  screen.replaceChildren(element('b', shortName(current)), status, element('small', secondary))
}

function flash(label, value) {
  if (!connected() || recording) return
  clearTimeout(screenTimer)
  $('.display').replaceChildren(element('b', label), element('span', value))
  screenTimer = setTimeout(showScreen, 1500)
}

function renderSessions() {
  $('#count').textContent = deck.sessions.size + ' / 6'
  $('.panel').inert = !online
  $('#new').disabled = !deck.freeSlot
  $('#demo').disabled = !deck.current
  $('#demo span').textContent = deck.playing ? 'Pause demo' : 'Run demo'
  $('#demo use').setAttribute('href', deck.playing ? '#pause' : '#play')
  const list = $('#sessions')
  for (const slot of slots) {
    const session = deck.sessions.get(slot)
    let row = $('#row-' + slot)
    if (!session) {
      row?.remove()
      continue
    }
    if (row?.dataset.id !== session.id) {
      row?.remove()
      row = element('button', '', 'session')
      row.id = 'row-' + slot
      row.dataset.id = session.id
      const identity = element('span', '', 'identity')
      identity.append(element('b', session.provider), element('small', session.project))
      row.append(element('span', slot, 'slot'), identity, element('span', '', 'badge'))
      row.onclick = () => deck.selected === slot ? openLog(deck.current) : selectSession(slot)
      const next = [...list.children].find(node => node.id > row.id)
      list.insertBefore(row, next ?? null)
    }
    row.setAttribute('aria-pressed', deck.selected === slot)
    row.title = deck.selected === slot ? 'Review ' + session.project : session.project + ' · ' + stateLabel(session.state)
    row.dataset.state = session.state
    row.lastChild.textContent = shortState(session.state)
  }
  if (deck.current) {
    list.querySelector('p')?.remove()
  } else {
    const hint = element('p', 'Connecting to the companion…')
    if (online && live) {
      hint.replaceChildren('In ', element('code', 'Companion/'), ', run ',
        element('code', 'npm run claude:local'), ' or ', element('code', 'npm run codex'), '.')
    } else if (online) {
      hint.textContent = 'Press + or an empty key to add a session.'
    }
    list.replaceChildren(hint)
  }
  if (live) {
    const items = deck.history.slice(0, 5).map(event => activityRow(event))
    if (!items.length) items.push(element('li', 'No events yet'))
    $('#recent ol').replaceChildren(...items)
    return
  }
  for (const button of $('#states').children) {
    button.disabled = !deck.current
    button.setAttribute('aria-pressed', button.dataset.state === deck.current?.state)
  }
}

function render() {
  clearTimeout(screenTimer)
  showScreen()
  renderSessions()
  document.body.classList.toggle('offline', !connected())
  $('#connection').disabled = !online
  $('#connection span').textContent = !online ? 'Reconnecting…' : pluggedIn ? 'Connected' : 'Disconnected'
  $('#toggle-connection span').textContent = connected() ? 'Disconnect deck' : 'Reconnect deck'
  for (const control of document.querySelectorAll('.surface button, .surface input')) {
    const simulatorOnly = ['mic', 'stop', 'new-session'].includes(control.id)
    control.disabled = !connected() || (live && simulatorOnly)
  }
  for (const slot of slots) {
    const button = $('#' + slot)
    const session = connected() && deck.sessions.get(slot)
    if (session) button.dataset.state = session.state
    else delete button.dataset.state
    button.setAttribute('aria-pressed', !!session && deck.selected === slot)
    const label = session ? session.project + ' · ' + stateLabel(session.state) : (live ? 'Empty' : 'New session')
    button.disabled = !connected() || (live && !session)
    button.setAttribute('aria-label', slot + ' · ' + label)
  }
  const angle = live ? slots.indexOf(previewSession()?.slot ?? deck.selected ?? 'A1') * 30
    : (efforts.indexOf(deck.current?.effort ?? 'Medium') - 1) * 70
  $('#effort').style.setProperty('--angle', angle + 'deg')
  $('#scroll').style.setProperty('--angle', -historyIndex * 25 + 'deg')
  renderFader('volume')
  renderFader('brightness')
  showActivity()
  if ($('#log').open) renderLog()
}

function showActivity() {
  const entry = deck.history[historyIndex]
  if (!online || !entry) {
    $('footer time').textContent = ''
    $('#latest').textContent = online ? 'Ready' : 'Waiting for companion'
    return
  }
  $('footer time').textContent = clock.format(entry.time)
  const prefix = entry.slot ? entry.slot + ' · ' + entry.provider + ' — ' : ''
  $('#latest').textContent = prefix + entry.message
}

function renderFader(id) {
  const control = $('#' + id)
  control.querySelector('input').value = faders[id]
  control.style.setProperty('--level', (100 - faders[id]) + '%')
  $('#' + id + '-value').value = faders[id] + '%'
}

function selectSession(slot) {
  send('select', { slot, id: deck.sessions.get(slot).id })
}

function activityRow(event, hideSlot = false) {
  const row = element('li', '')
  const prefix = !hideSlot && event.slot ? event.slot + ' · ' : ''
  row.append(element('time', clock.format(event.time)), element('span', prefix + event.message))
  return row
}

function renderLog() {
  const session = reviewedSession
  $('#log-title').textContent = session ? session.slot + ' · ' + session.provider : 'Activity'
  $('#details').hidden = !session
  if (session) {
    const details = [session.project, stateLabel(session.state)]
    if (!live) details.push(session.effort + ' effort')
    $('#details').textContent = details.join(' · ')
  }
  $('#remove').hidden = live || !session
  const items = deck.history.filter(event => !session || event.id === session.id)
    .map(event => activityRow(event, !!session))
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
  send('add', { provider: data.get('provider'), project: data.get('project'), slot: targetSlot })
  $('#editor').close()
}

$('#remove').onclick = () => {
  const { slot, id } = reviewedSession
  send('remove', { slot, id })
  $('#log').close()
}

$('#demo').onclick = () => send(deck.playing ? 'pause' : 'play')
$('#reset').onclick = () => {
  pluggedIn = true
  recording = false
  faders.volume = 65
  faders.brightness = 50
  send('reset')
}

$('#toggle-connection').onclick = () => {
  $('#connection-menu').hidePopover()
  recording = false
  pluggedIn = !pluggedIn
  render()
}

$('#activity-log').onclick = () => openLog()
$('#help').onclick = () => $('#guide').showModal()
$('#new').onclick = () => newSession()

for (const state of Object.keys(states)) {
  if (['idle', 'stale', 'menu'].includes(state)) continue
  const button = element('button', '', 'outline')
  button.dataset.state = state
  button.title = states[state]
  button.innerHTML = '<svg><use href="#' + state + '"/></svg>' + shortState(state)
  button.onclick = () => send('setState', { id: deck.current.id, state })
  $('#states').append(button)
}

const commands = {
  'new-session': ['New', 'New session', 'plus', () => newSession()],
  mic: ['Voice', 'Hold to talk', 'voice-icon', () => setMic(!recording)],
  stop: ['Stop', 'Interrupt', 'stop-icon', () => send('interrupt', { id: deck.current?.id })],
  focus: ['Focus', 'Focus waiting', 'focus-icon', () => send('focus')],
  review: ['Review', 'Review session', 'review-icon', () => openLog(deck.current)],
  profile: ['Profile', 'Focus filter', 'profile-icon', () => send('profile')],
}

function setMic(on) {
  if (recording === on) return
  recording = on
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

const keyRows = [
  ['A1', 'A2', 'A3'],
  ['A4', 'A5', 'A6'],
  ['new-session', 'stop', 'review'],
  ['mic', 'focus', 'profile'],
]

for (const id of keyRows.flat()) {
  const button = element('button', '', 'key')
  button.id = id
  if (slots.includes(id)) {
    button.append(element('span', id, 'cap'))
    button.onclick = () => {
      if (deck.sessions.has(id)) selectSession(id)
      else newSession(id)
    }
  } else {
    const [name, label, icon, action] = commands[id]
    button.setAttribute('aria-label', label)
    button.innerHTML = '<svg aria-hidden="true"><use href="#' + icon + '"/></svg>'
    button.append(element('span', name))
    button.onclick = event => {
      if (id !== 'mic' || event.detail === 0) action()
    }
    const guide = element('div', '')
    guide.append(button.firstChild.cloneNode(true), label)
    $('.guide-keys').append(guide)
  }
  bindHint(button, () => button.getAttribute('aria-label'))
  $('.keys').append(button)
}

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
  if (connected() && /^[1-6]$/.test(event.key)) $('#A' + event.key).click()
})

function turnDial(id, steps) {
  if (id === 'effort') {
    if (live) {
      previewId = browseSessions(deck.sessions, previewSession() ?? deck.current, steps)?.id
      return render()
    }
    if (!deck.current) return
    send('effort', { id: deck.current.id, steps })
  } else {
    if (!deck.history.length) return
    historyIndex = clamp(historyIndex - steps, deck.history.length - 1)
    render()
    const { slot, message } = deck.history[historyIndex]
    flash(slot ?? 'Log', message.slice(0, 23))
  }
}

for (const id of ['effort', 'scroll']) {
  const dial = $('#' + id)
  const label = id === 'scroll' ? 'Scroll activity' : live ? 'Browse sessions' : 'Adjust effort'
  dial.dataset.caption = id === 'scroll' ? 'Scroll' : live ? 'Browse' : 'Effort'
  dial.setAttribute('aria-label', label)
  bindHint(dial, () => label)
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
    if (id === 'effort' && live) {
      const session = previewId ? previewSession() : deck.current
      if (session && session.state !== 'stale') selectSession(session.slot)
      return
    }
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
  const label = () => fader.querySelector('input').getAttribute('aria-label') + ' · ' + faders[id] + '%'
  bindHint(fader, label)
  fader.oninput = event => {
    faders[id] = event.target.valueAsNumber
    renderFader(id)
    hint(fader, label())
    flash(event.target.getAttribute('aria-label'), faders[id] + '%')
  }
}

render()

const stream = new EventSource('/api/' + mode + '/events')
stream.onmessage = event => {
  online = true
  receive(JSON.parse(event.data))
}
stream.onerror = () => {
  online = false
  if (live) {
    for (const session of deck.sessions.values()) session.state = 'stale'
    deck.waiting = []
    deck.focusQueue = []
  }
  recording = false
  $('#log').close()
  $('#editor').close()
  render()
}
