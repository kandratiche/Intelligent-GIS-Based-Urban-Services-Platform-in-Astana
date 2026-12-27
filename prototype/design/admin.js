// The administrator screen: the queue, the cameras, the wind limit and the decisions of today.
const $ = (selector, root = document) => root.querySelector(selector)
const NOW = 16 * 60 + 21
const clockText = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

const queue = [
  ...HAZARDS.filter((h) => h.status === 'pending').map((h) => ({ ...h, kind: 'hazards', name: h.title })),
  ...EVENTS.filter((e) => e.status === 'pending').map((e) => ({ ...e, kind: 'events' })),
]
const decisions = [{ id: 'h1', name: 'Icy road, Respubliki Ave bridge', decision: 'Approved', time: '09:24' }]
let show = 'all'
let limit = ALERT.threshold
let savedLimit = ALERT.threshold
const maps = {}

const KINDS = [['all', 'All', 'inbox'], ['hazards', 'Hazards', 'triangle-alert'], ['events', 'Events', 'calendar-days']]
const waiting = (kind) => queue.filter((x) => kind === 'all' || x.kind === kind).length
const cameras = LOTS.map((lot) => {
  const time = Math.min(NOW - 1, lot.until ?? Infinity)
  return { name: lot.name, time: clockText(time), silent: NOW - time }
})
const silentCameras = cameras.filter((c) => c.silent > 10)

// ---- Numbers ----

function updateNumbers() {
  const [all, hazards, events] = KINDS.map(([kind]) => waiting(kind))
  flip($('#n-waiting'), all)
  $('#t-waiting').textContent = all ? `Hazard reports ${hazards}, events ${events}` : 'Everything is checked'
  flip($('#n-old'), silentCameras.length)
  $('#t-old').textContent = silentCameras.length ? `${silentCameras[0].name}, since ${silentCameras[0].time}` : `All ${cameras.length} cameras send data`
  $('.tile.hatched').style.setProperty('--shown', silentCameras.length ? 1 : 0)
  const active = ALERT.gust >= savedLimit
  flip($('#n-wind'), active ? ALERT.gust : 'None')
  $('#wind-active').hidden = !active
  $('#u-wind').textContent = active ? 'm/s' : ''
  $('#t-wind').textContent = active ? `Automatic, from ${ALERT.from} to ${ALERT.until}. ${ALERT.provider}, updated ${ALERT.updated}` : `Strongest gusts in the forecast: ${ALERT.gust} m/s`
  KINDS.forEach(([kind], i) => {
    $(`#menu [data-show="${kind}"] .count`).textContent = [all, hazards, events][i]
  })
}

// ---- Queue ----

function cardView(x) {
  const isEvent = x.kind === 'events'
  const lead = isEvent ? `<span class="date">${x.day}<small>${x.month}</small></span>` : `<span class="badge">${icon(CATEGORIES[x.category].icon)}</span>`
  const note = isEvent ? `Event, ${x.place}` : `${CATEGORIES[x.category].name}${x.photo ? ', photo attached' : ''}`
  const fact = (name, value) => `<div><dt>${name}</dt><dd>${value}</dd></div>`
  const facts = isEvent
    ? fact('Date and time', `${x.day} ${x.month}, ${x.time}`) + fact('Kind', x.outdoor ? 'Outdoor' : 'Indoor') + fact('Sent', x.date) + fact('Wind', x.wind ? 'Alert at this time' : 'No alert at this time')
    : fact('Sent', x.date) + fact('Photo', x.photo ? 'Attached' : 'None')
  return `<article class="card" data-id="${x.id}">
    <div class="row"><button type="button" class="card-head with-icon" aria-expanded="false" style="grid-template-columns:40px 1fr">${lead}<span><strong>${x.name}</strong><span class="caption">${note}, sent ${x.date.split(', ')[1]}</span></span></button>
      <div class="actions">${requestButton('Reject', 'Saving', 'Rejected', 'quiet', `data-decision="Rejected" aria-label="Reject: ${x.name}"`)}${requestButton('Approve', 'Saving', 'Approved', '', `data-decision="Approved" aria-label="Approve: ${x.name}"`)}</div></div>
    <div class="card-body" style="height:0" inert><div class="review">
      <div><p>${isEvent ? `${x.name} at ${x.place}.` : x.text}</p><dl class="facts">${facts}</dl>
        <label>Reason, the author will see it<input type="text" maxlength="200" data-reason></label></div>
      <div class="mini-map" role="img" aria-label="The place on the map"></div></div></div></article>`
}
function renderQueue(first) {
  const index = KINDS.findIndex(([kind]) => kind === show)
  document.querySelectorAll('#kinds button').forEach((b, i) => { b.setAttribute('aria-selected', i === index); b.tabIndex = i === index ? 0 : -1 })
  document.querySelectorAll('#menu [data-show]').forEach((b) => b.setAttribute('aria-current', b.dataset.show === show))
  movePlate($('#kinds'), index, first)
  Object.keys(maps).forEach((id) => { maps[id].remove(); delete maps[id] })
  const list = queue.filter((x) => show === 'all' || x.kind === show)
  $('#queue').innerHTML = list.map(cardView).join('') || emptyView()
  if (list.length) openCard($('#queue .card'), true)
}
const emptyView = () => `<div class="state"><h2>The queue is empty</h2><p>New reports and events appear here.</p></div>`

function openCard(card, instantly) {
  const wasOpen = card.classList.contains('open')
  document.querySelectorAll('#queue .card.open').forEach((other) => setOpen(other, false))
  if (wasOpen) return
  setOpen(card, true, instantly)
  const { id } = card.dataset
  if (maps[id]) return
  const x = queue.find((item) => item.id === id)
  const map = L.map($('.mini-map', card), { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, keyboard: false, touchZoom: false })
  map.attributionControl.setPrefix('')
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }).addTo(map)
  map.setView(x.at, 14)
  L.marker(x.at, { icon: L.divIcon({ className: '', html: `<div class="pin">${icon(x.kind === 'events' ? 'calendar-days' : CATEGORIES[x.category].icon)}</div>`, iconSize: [36, 36] }), interactive: false, keyboard: false }).addTo(map)
  maps[id] = map
}

/** The card leaves to the side of the decision, the others close the gap. */
async function decide(card, button) {
  const other = card.querySelector(`[data-decision]:not([data-decision="${button.dataset.decision}"])`)
  if (other.dataset.state === 'busy' || other.dataset.state === 'done') return
  if (!(await send(button, fakeRequest))) return
  const x = queue.find((item) => item.id === card.dataset.id)
  queue.splice(queue.indexOf(x), 1)
  decisions.unshift({ id: x.id, name: x.name, decision: button.dataset.decision, time: clockText(NOW) })
  updateNumbers()
  renderDecisions(true)
  await new Promise((next) => setTimeout(next, 350)) // let the tick be seen
  if (!card.isConnected) return
  const next = card.nextElementSibling ?? card.previousElementSibling
  card.inert = true
  if (!calm.matches) {
    const gap = card.offsetHeight + 8
    await Motion.animate(card, { x: [0, button.dataset.decision === 'Approved' ? 48 : -48], opacity: [1, 0] }, { duration: 0.16, ease: [0.22, 1, 0.36, 1] })
    let below = card.nextElementSibling
    const rest = []
    for (; below; below = below.nextElementSibling) rest.push(below)
    card.remove()
    rest.forEach((el) => Motion.animate(el, { y: [gap, 0] }, SPRING))
  } else card.remove()
  if (!$('#queue .card')) $('#queue').innerHTML = emptyView()
  next?.querySelector('.card-head')?.focus({ preventScroll: true })
}

// ---- Cameras, wind limit, decisions ----

function renderCameras() {
  $('#camera-list').innerHTML = cameras.map((c) => `<li><span><strong>${c.name}</strong><span class="caption muted">Last reading ${c.time}</span></span>${c.silent > 10 ? `<span class="tag outdated"><span>? No data for ${c.silent} min</span></span>` : `<span class="tag">Working</span>`}</li>`).join('')
}
function renderLimit() {
  flip($('#limit'), limit)
  const changed = limit !== savedLimit
  $('#wind-note').textContent = ALERT.gust >= limit
    ? `${changed ? 'After saving, t' : 'T'}he forecast of ${ALERT.gust} m/s raises an alert`
    : `${changed ? 'After saving, t' : 'T'}he forecast of ${ALERT.gust} m/s raises no alert`
  const button = $('#save .btn')
  if (button.dataset.state !== 'busy') button.dataset.state = changed ? 'idle' : button.dataset.state === 'done' ? 'done' : 'idle'
  button.disabled = !changed && button.dataset.state !== 'done'
  button.style.opacity = button.disabled ? 0.4 : 1
}
function renderDecisions(isNew) {
  $('#done').innerHTML = decisions.slice(0, 5).map((d) => `<li data-id="${d.id}"><span><strong>${d.name}</strong><span class="caption muted">${d.decision}, ${d.time}</span></span>${d.decision === 'Approved' ? requestButton('Withdraw', 'Saving', 'Withdrawn', 'quiet', `aria-label="Withdraw: ${d.name}"`) : ''}</li>`).join('')
  if (isNew) reveal([$('#done').firstElementChild])
}

// ---- Clicks ----

function choose(kind) {
  if (show === kind) return
  show = kind
  renderQueue()
}
$('#kinds').insertAdjacentHTML('beforeend', KINDS.map(([kind, name]) => `<button type="button" role="tab" data-show="${kind}">${name}</button>`).join(''))
KINDS.forEach(([kind, name, i]) => { $(`#menu [data-show="${kind}"]`).innerHTML = `${icon(i)}<span>${name}</span><span class="count"></span>` })
$('#menu [data-jump="cameras"]').innerHTML = `${icon('camera')}<span>Cameras</span><span class="count">${cameras.length}</span>`
$('#menu [data-jump="wind"]').innerHTML = `${icon('wind')}<span>Wind alert limit</span><span></span>`
document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)))
$('[data-step="-1"]').innerHTML = icon('minus')
$('[data-step="1"]').innerHTML = icon('plus')
$('#save').innerHTML = requestButton('Save', 'Saving', 'Saved')
$('#now').textContent = `${TODAY}, ${clockText(NOW)}`

document.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  const { show: kind, jump, decision, step } = b.dataset
  if (kind) choose(kind)
  if (jump) { $(`#${jump}`).scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); $(`#${jump}`).focus({ preventScroll: true, focusVisible: true }) }
  if (b.matches('#queue .card-head')) openCard(b.closest('.card'))
  if (decision) decide(b.closest('.card'), b)
  if (step) { limit = Math.min(40, Math.max(5, limit + Number(step))); renderLimit() }
})
$('#kinds').addEventListener('keydown', (e) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
  if (!step) return
  const next = KINDS[(KINDS.findIndex(([kind]) => kind === show) + step + 3) % 3][0]
  choose(next)
  $(`#kinds [data-show="${next}"]`).focus()
})
$('#save').addEventListener('click', async (e) => {
  const b = e.target.closest('.btn')
  if (!b || b.disabled) return
  const wanted = limit
  if (await send(b, fakeRequest)) { savedLimit = wanted; updateNumbers() }
  renderLimit()
})
$('#done').addEventListener('click', async (e) => {
  const b = e.target.closest('.btn')
  if (!b || !(await send(b, fakeRequest))) return
  const { id } = b.closest('li').dataset
  const d = decisions.find((x) => x.id === id && x.decision === 'Approved')
  setTimeout(() => { decisions.unshift({ ...d, decision: 'Withdrawn', time: clockText(NOW) }); decisions.splice(decisions.indexOf(d), 1, { ...d, decision: 'Approved, later withdrawn' }); renderDecisions(true) }, 500)
})

renderQueue(true)
renderCameras()
renderLimit()
renderDecisions()
updateNumbers()
reveal(document.querySelectorAll('#queue .card'))
