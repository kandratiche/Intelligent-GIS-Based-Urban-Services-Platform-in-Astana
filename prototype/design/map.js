// The map screen. No framework here: the app will use React, the mockup only shows the behaviour.
const $ = (selector) => document.querySelector(selector)
const phone = matchMedia('(max-width: 860px)')
const TABS = [
  { id: 'parking', name: 'Parking', icon: 'square-parking', layer: 'Parking lots' },
  { id: 'hazards', name: 'Hazards', icon: 'triangle-alert', layer: 'Hazards' },
  { id: 'events', name: 'Events', icon: 'calendar-days', layer: 'Events' },
  { id: 'weather', name: 'Weather', icon: 'wind', layer: 'Wind alert' },
]
const STATUS = { free: 'Free', filling: 'Filling', full: 'Full', outdated: 'Data outdated' }
const SEVERITY = { high: 'High', medium: 'Medium', low: 'Low' }

const state = {
  tab: 'parking',
  clock: 16 * 60 + 20, // time of the newest reading
  mode: 'loading', // loading, ready or error
  status: 'all',
  category: 'all',
  severity: 'all',
  mine: false,
  chosen: null, // { kind, id }
  form: null,
  layers: { parking: true, hazards: true, events: true, weather: true },
}
const clockText = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

// ---- Parking rules, the same limits as in poc/parking-occupancy/occupancy/lot.py ----

function readings(lot) {
  const end = Math.min(state.clock, lot.until ?? Infinity)
  return RECORDED[lot.camera].free
    .map((free, i) => ({ time: FIRST_READING + i * STEP + lot.delay, free }))
    .filter((reading) => reading.time <= end)
}
function lotView(lot) {
  const { capacity } = RECORDED[lot.camera]
  const last = readings(lot).at(-1)
  const age = state.clock + 1 - last.time
  let status = 'full'
  if (last.free * 100 >= 30 * capacity) status = 'free'
  else if (last.free * 100 >= 10 * capacity) status = 'filling'
  if (age > 10) status = 'outdated'
  return { ...lot, capacity, status, age, time: clockText(last.time), free: status === 'outdated' ? null : last.free }
}
const byId = (list, id) => list.find((item) => item.id === id)

// ---- Map ----

const map = L.map('map', { zoomControl: false, attributionControl: true, zoomAnimation: !calm.matches })
map.attributionControl.setPrefix('')
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
}).addTo(map)

const groups = { parking: L.layerGroup().addTo(map), hazards: L.layerGroup().addTo(map), events: L.layerGroup().addTo(map) }
const markers = {} // id -> Leaflet marker

function addMarker(kind, item, html, label) {
  const marker = L.marker(item.at, {
    icon: L.divIcon({ className: 'mk-wrap', html, iconSize: [44, 44] }),
    riseOnHover: true,
    zIndexOffset: kind === 'parking' ? 500 : 0,
  })
  marker.addTo(groups[kind])
  const el = marker.getElement()
  el.setAttribute('aria-label', label)
  marker.on('click', () => choose(kind, item.id))
  marker.on('keypress', (e) => e.originalEvent.key === 'Enter' && choose(kind, item.id))
  markers[item.id] = marker
}
const markerBody = (id) => markers[id]?.getElement()?.querySelector('.mk')

function drawMarkers() {
  LOTS.map(lotView).forEach((lot) =>
    addMarker('parking', lot, `<div class="mk ${lot.status}"><span class="flip"><span class="now">${lot.free ?? '?'}</span></span></div>`, lotLabel(lot)))
  HAZARDS.filter((h) => h.status === 'approved').forEach((h) =>
    addMarker('hazards', h, `<div class="mk hazard ${h.severity}">${icon(CATEGORIES[h.category].icon)}</div>`, `${h.title}, ${h.severity}`))
  EVENTS.filter((e) => e.status === 'approved').forEach((e) =>
    addMarker('events', e, `<div class="mk event">${icon('calendar-days', 14)}</div>`, e.name))
}
const lotLabel = (lot) => `${lot.name}, ${lot.free === null ? 'data outdated' : `${lot.free} free, ${STATUS[lot.status]}`}`

/** The part of the map that no panel covers. */
function freeArea() {
  if (phone.matches) return { left: 0, right: 0, top: 72, bottom: innerHeight - sheetTop() }
  return { left: 460, right: 60, top: 64, bottom: $('#detail').hidden ? 40 : 180 }
}
function moveTo(at) {
  const area = freeArea()
  const zoom = map.getZoom()
  const shift = [(area.right - area.left) / 2, (area.bottom - area.top) / 2]
  map.setView(map.unproject(map.project(at, zoom).add(shift), zoom), zoom, { animate: !calm.matches, pan: { duration: 0.5 } })
}
function wholeCity(animate = true) {
  const area = freeArea()
  map.fitBounds(L.latLngBounds(LOTS.map((lot) => lot.at)), {
    paddingTopLeft: [area.left + 40, area.top + 32],
    paddingBottomRight: [area.right + 40, area.bottom + 32],
    animate: animate && !calm.matches,
    maxZoom: 14,
  })
}

// ---- Choosing a record ----

function choose(kind, id) {
  const same = state.chosen?.id === id
  state.form = null
  state.chosen = { kind, id }
  if (state.tab !== kind || !$(`[data-id="${id}"]`)) {
    if (state.tab !== kind) Object.assign(state, { status: 'all', category: 'all', severity: 'all', mine: false })
    state.tab = kind
    render()
  }
  openChosen()
  if (phone.matches && sheet.at === 'peek') sheet.go('half')
  const item = byId({ parking: LOTS, hazards: HAZARDS, events: EVENTS }[kind], id)
  if (!same || !phone.matches) moveTo(item.at)
}
function closeChosen() {
  state.chosen = null
  openChosen()
}
/** Bring cards, markers and the detail card in line with state.chosen. */
function openChosen(instantly) {
  const id = state.chosen?.id
  document.querySelectorAll('#list .card').forEach((card) => {
    const open = card.dataset.id === id
    if (open !== card.classList.contains('open')) setOpen(card, open, instantly)
    if (open) requestAnimationFrame(() => card.scrollIntoView({ block: phone.matches ? 'start' : 'nearest', behavior: calm.matches || instantly ? 'auto' : 'smooth' }))
  })
  Object.keys(markers).forEach((key) => {
    markerBody(key)?.classList.toggle('chosen', key === id)
    markers[key].setZIndexOffset(key === id ? 2000 : LOTS.some((lot) => lot.id === key) ? 500 : 0)
  })
  drawDetail()
}

// ---- Lists ----

const tag = (kind, content) => `<span class="tag ${kind}"><span>${content}</span></span>`
const lotTag = (lot) => tag(lot.status, lot.free === null ? `? ${STATUS.outdated}` : `${STATUS[lot.status]} <b>${lot.free}</b>`)
const age = (minutes) => `${minutes} min ago`
const fact = (name, value, wide = '') => `<div class="${wide}"><dt>${name}</dt><dd>${value}</dd></div>`

function card(kind, item, head, body, withIcon = '') {
  return `<article class="card" data-id="${item.id}" data-kind="${kind}">
    <button type="button" class="card-head ${withIcon}" aria-expanded="false">${head}</button>
    <div class="card-body" style="height:0" inert><div>${body}</div></div></article>`
}
function lotCard(lot) {
  return card('parking', lot, `<span><strong>${lot.name}</strong><span class="caption">${lot.time}, ${age(lot.age)}</span></span>${lotTag(lot)}`, lotBody(lot))
}
function lotBody(lot) {
  const top = lot.free === null
    ? `<div class="no-data"><b>?</b><p class="caption">No new reading since ${lot.time}. The number of free places is not known.</p></div>`
    : `<p class="big"><span class="flip"><span class="now">${lot.free}</span></span><span class="muted">of ${lot.capacity} places are free</span></p>`
  return `${top}
    <dl class="facts">${fact('Last reading', lot.time)}${fact('Source', 'Recording')}${fact('Counted', 'Automatic')}</dl>
    ${chart(lot)}`
}
function hazardCard(h) {
  const category = CATEGORIES[h.category]
  const right = h.status === 'pending' ? tag('', 'Pending') : tag(h.severity, SEVERITY[h.severity])
  return card('hazards', h, `<span class="badge">${icon(category.icon)}</span><span><strong>${h.title}</strong><span class="caption">${category.name}, ${h.date}</span></span>${right}`,
    `<p>${h.text}</p><dl class="facts two">${fact('Reported', h.date)}${fact('Reported by', h.from)}</dl>`, 'with-icon')
}
function eventCard(e) {
  const wind = e.wind ? `<span class="caption wind-mark">${icon('wind', 14)}Wind alert at this time</span>` : ''
  return card('events', e, `<span class="date">${e.day}<small>${e.month}</small></span><span><strong>${e.name}</strong><span class="caption">${e.place}, ${e.time}</span>${wind}</span>${tag('', e.outdoor ? 'Outdoor' : 'Indoor')}`,
    `${e.wind ? `<p>Gusts up to ${ALERT.gust} m/s are expected from ${ALERT.from}. ${ADVICE[1]}.</p>` : `<p>No wind alert at this time.</p>`}<dl class="facts two">${fact('Place', e.place)}${fact('Time', `${e.day} ${e.month}, ${e.time}`)}</dl>`, 'with-icon')
}
function weatherView() {
  if (!state.layers.weather) return stateBox('The wind alert is switched off', 'Turn it on in Layers to see it here.')
  return `<article class="card open" style="padding:16px">
    <p class="big"><span class="flip"><span>${ALERT.gust}</span></span><span class="muted">m/s gusts expected</span></p>
    <dl class="facts">${fact('Starts', `Today, ${ALERT.from}`)}${fact('Ends', `Today, ${ALERT.until}`)}${fact('Alert limit', `${ALERT.threshold} m/s`)}${fact('Source', ALERT.provider)}${fact('Updated', `Today, ${ALERT.updated}`)}${fact('Raised', 'Automatic')}</dl>
    <h3>What to do</h3><ul class="advice">${ADVICE.map((a) => `<li>${icon('check')}${a}</li>`).join('')}</ul></article>`
}
const stateBox = (title, text, button = '') => `<div class="state"><h2>${title}</h2><p>${text}</p>${button}</div>`

function filtersView() {
  if (state.mode !== 'ready' || state.form) return ''
  if (state.tab === 'parking')
    return ['all', 'free', 'filling', 'full', 'outdated'].map((s) =>
      `<button type="button" class="chip" data-status="${s}" aria-pressed="${state.status === s}">${s === 'all' ? 'All' : s === 'outdated' ? 'Outdated' : STATUS[s]}</button>`).join('')
  if (state.tab === 'hazards') {
    const options = (all, names, chosen) => [['all', all], ...Object.entries(names)].map(([v, n]) => `<option value="${v}" ${v === chosen ? 'selected' : ''}>${n}</option>`).join('')
    const names = Object.fromEntries(Object.entries(CATEGORIES).map(([k, c]) => [k, c.name]))
    return `<select class="chip" data-filter="category" aria-label="Category">${options('Category', names, state.category)}</select>
      <select class="chip" data-filter="severity" aria-label="Severity">${options('Severity', SEVERITY, state.severity)}</select>
      <button type="button" class="chip" data-mine aria-pressed="${state.mine}">My reports</button>`
  }
  return ''
}
function listView() {
  if (state.form) return formView()
  if (state.mode === 'loading') return '<div class="skeleton"><i></i><i></i></div>'.repeat(4)
  if (state.mode === 'error')
    return stateBox('The data did not load', 'Check the connection and try again.', requestButton('Try again', 'Loading', 'Loaded', '', 'data-retry'))
  const reset = '<button type="button" class="btn quiet" data-reset>Show all</button>'
  if (state.tab === 'parking') {
    const lots = LOTS.map(lotView).filter((lot) => state.status === 'all' || lot.status === state.status)
    lots.sort((a, b) => (b.free ?? -1) - (a.free ?? -1))
    return lots.map(lotCard).join('') || stateBox('No lots here now', `No parking lot has the status ${STATUS[state.status]}.`, reset)
  }
  if (state.tab === 'hazards') {
    const list = HAZARDS.filter((h) => (state.mine ? h.mine : h.status === 'approved'))
      .filter((h) => state.category === 'all' || h.category === state.category)
      .filter((h) => state.severity === 'all' || h.severity === state.severity)
    const report = `<button type="button" class="btn accent" data-report style="width:100%">Report a hazard <span class="arrow">${icon('arrow-right')}</span></button>`
    if (state.mine && !HAZARDS.some((h) => h.mine)) return stateBox('You have not sent a report yet', 'A report becomes public after an administrator checks it.', report)
    return report + (list.map(hazardCard).join('') || stateBox('No hazards here', 'Nothing matches these filters.', reset))
  }
  if (state.tab === 'events') return EVENTS.filter((e) => e.status === 'approved').map(eventCard).join('')
  return weatherView()
}
function summary() {
  if (state.mode !== 'ready') return state.mode === 'error' ? 'No connection to the server' : 'Loading'
  if (state.form) return 'An administrator checks it before it is public'
  const lots = LOTS.map(lotView)
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`
  if (state.tab === 'parking') {
    const open = lots.filter((l) => l.free).length
    const old = lots.filter((l) => l.free === null).length
    return `Free places in ${open} of ${lots.length} lots${old ? `, no fresh data from ${old}` : ''}`
  }
  if (state.tab === 'hazards') return `${count(HAZARDS.filter((h) => h.status === 'approved').length, 'hazard', 'hazards')} on the map`
  if (state.tab === 'events') return `${count(EVENTS.filter((e) => e.status === 'approved').length, 'event', 'events')} in the next 30 days`
  return `Wind alert from ${ALERT.from} today`
}

function render({ first = false } = {}) {
  const index = TABS.findIndex((t) => t.id === state.tab)
  document.querySelectorAll('#tabs button').forEach((b, i) => { b.setAttribute('aria-selected', i === index); b.tabIndex = i === index ? 0 : -1 })
  document.querySelectorAll('#bottom-nav button').forEach((b, i) => (i === index ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')))
  movePlate($('#tabs'), index, first)
  $('#title').textContent = state.form ? 'Report a hazard' : phone.matches ? TABS[index].name : 'Astana City Map'
  $('#summary').textContent = summary()
  $('#filters').innerHTML = filtersView()
  $('#list').innerHTML = listView()
  $('#list').scrollTop = 0
  $('#new-report').setAttribute('aria-pressed', Boolean(state.form))
  $('#my-reports').setAttribute('aria-pressed', state.tab === 'hazards' && state.mine && !state.form)
  map.getContainer().classList.toggle('placing', Boolean(state.form))
}

// ---- Day chart: every stored reading, hatched where there is none ----

const CHART = { w: 336, h: 88, from: 8 * 60, to: 20 * 60 }
const chartX = (time) => ((time - CHART.from) / (CHART.to - CHART.from)) * CHART.w
const chartY = (lot, free) => CHART.h - 2 - (free / lot.capacity) * (CHART.h - 8)

function chart(lot) {
  const all = readings(lot)
  const last = all.at(-1)
  const steps = all.map((r) => `H${chartX(r.time).toFixed(1)}V${chartY(lot, r.free).toFixed(1)}`).join('')
  const line = `M${chartX(all[0].time).toFixed(1)} ${chartY(lot, all[0].free).toFixed(1)}${steps}`
  const [start, end] = [chartX(all[0].time), chartX(last.time)]
  const gap = (x, w) => (w > 1 ? `<rect x="${x}" y="0" width="${w}" height="${CHART.h}" rx="4" fill="url(#hatch-${lot.id})"/>` : '')
  const limit = chartY(lot, lot.capacity * 0.3)
  return `<figure class="chart" style="margin-inline:0;margin-bottom:0" data-chart="${lot.id}">
    <header><span>Free places today</span><span class="muted" data-readout>${clockText(last.time)}, ${last.free} free</span></header>
    <svg viewBox="0 0 ${CHART.w} ${CHART.h}" tabindex="0" role="img" aria-label="Free places from ${clockText(all[0].time)} to ${clockText(last.time)}: lowest ${Math.min(...all.map((r) => r.free))}, highest ${Math.max(...all.map((r) => r.free))} of ${lot.capacity}. Use the arrow keys to read single values.">
      <defs><pattern id="hatch-${lot.id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" stroke="#B9B4AA" stroke-width="1.5"/></pattern></defs>
      ${gap(0, start - 2)}${gap(end + 8, CHART.w - end - 8)}
      <path d="${line}V${CHART.h}H${start}Z" fill="#111" opacity="0.08"/>
      <path d="M0 ${limit}H${end}" stroke="#66635C" stroke-width="1" stroke-dasharray="2 4"/>
      <path d="${line}" fill="none" stroke="#111" stroke-width="2" stroke-linejoin="round"/>
      <path data-cursor d="M0 0V${CHART.h}" stroke="#111" stroke-width="1" opacity="0"/>
      <circle data-dot cx="${end}" cy="${chartY(lot, last.free)}" r="5" fill="#D8F34E" stroke="#111" stroke-width="2"/>
    </svg>
    <div class="hours caption muted" aria-hidden="true"><span>08:00</span><span>12:00</span><span>16:00</span><span>20:00</span></div>
    <figcaption class="caption muted" style="margin-top:8px">Dashed line: 30% of places, the limit for Free. Hatched: no data.</figcaption></figure>`
}
/** Show one reading in the chart, or the last one when `time` is empty. */
function readChart(figure, time) {
  const lot = lotView(byId(LOTS, figure.dataset.chart))
  const all = readings(lot)
  const r = time === undefined ? all.at(-1) : all.reduce((best, x) => (Math.abs(x.time - time) < Math.abs(best.time - time) ? x : best))
  figure.dataset.time = r.time
  figure.querySelector('[data-readout]').textContent = `${clockText(r.time)}, ${r.free} free`
  const cursor = figure.querySelector('[data-cursor]')
  cursor.setAttribute('transform', `translate(${chartX(r.time)} 0)`)
  cursor.setAttribute('opacity', time === undefined ? 0 : 1)
  const dot = figure.querySelector('[data-dot]')
  dot.setAttribute('cx', chartX(r.time))
  dot.setAttribute('cy', chartY(lot, r.free))
}
$('#list').addEventListener('pointermove', (e) => {
  const svg = e.target.closest('.chart svg')
  if (!svg) return
  const box = svg.getBoundingClientRect()
  readChart(svg.closest('.chart'), CHART.from + ((e.clientX - box.left) / box.width) * (CHART.to - CHART.from))
})
$('#list').addEventListener('pointerout', (e) => { if (e.target.closest('.chart svg') && !e.relatedTarget?.closest?.('.chart svg')) readChart(e.target.closest('.chart')) })
$('#list').addEventListener('focusout', (e) => { if (e.target.matches('.chart svg')) readChart(e.target.closest('.chart')) })
$('#list').addEventListener('keydown', (e) => {
  if (!e.target.matches('.chart svg') || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return
  e.preventDefault()
  const figure = e.target.closest('.chart')
  readChart(figure, Number(figure.dataset.time ?? state.clock) + (e.key === 'ArrowLeft' ? -STEP : STEP))
})

// ---- Detail card over the map ----

function drawDetail() {
  const box = $('#detail')
  const { kind, id } = state.chosen ?? {}
  if (!id || state.form) {
    box.hidden = true
    return
  }
  let title, mark, facts
  if (kind === 'parking') {
    const lot = lotView(byId(LOTS, id))
    title = lot.name
    mark = lotTag(lot)
    const next = lot.free === null ? 'Not known' : clockText(state.clock + STEP)
    facts = fact('Places', lot.capacity) + fact('Taken', lot.free === null ? 'Not known' : lot.capacity - lot.free) + fact('Next reading', next) +
      fact('What you see', `Recording from a car park in Italy, ${RECORDED[lot.camera].day}, placed on the map of Astana`, 'wide')
  } else if (kind === 'hazards') {
    const h = byId(HAZARDS, id)
    title = h.title
    mark = h.status === 'pending' ? tag('', 'Pending') : tag(h.severity, SEVERITY[h.severity])
    facts = fact('Category', CATEGORIES[h.category].name) + fact('Reported', h.date) + fact('Reported by', h.from) + fact('Description', h.text, 'wide')
  } else {
    const e = byId(EVENTS, id)
    title = e.name
    mark = tag('', e.outdoor ? 'Outdoor' : 'Indoor')
    facts = fact('Place', e.place) + fact('Date', `${e.day} ${e.month}`) + fact('Time', e.time) +
      fact('Wind', e.wind ? `<span class="wind-mark">${icon('wind', 14)}Gusts up to ${ALERT.gust} m/s from ${ALERT.from}</span>` : 'No alert at this time', 'wide')
  }
  const isNew = box.hidden || box.dataset.id !== id
  box.dataset.id = id
  box.hidden = false
  box.innerHTML = `<header><h2>${title}</h2>${mark}<button type="button" class="icon-btn" data-close aria-label="Close details">${icon('x')}</button></header><dl class="facts">${facts}</dl>`
  if (isNew) Motion.animate(box, calm.matches ? { opacity: [0, 1] } : { opacity: [0, 1], y: [12, 0] }, calm.matches ? { duration: 0.16 } : SPRING)
}

// ---- New readings ----

/** The next frame of the recordings. Changes only what has really changed. */
function tick(minutes = STEP) {
  const last = FIRST_READING + (RECORDED.A.free.length - 1) * STEP
  if (state.clock >= last || state.mode !== 'ready') return
  const before = Object.fromEntries(LOTS.map((lot) => [lot.id, lotView(lot)]))
  state.clock = Math.min(state.clock + minutes, last)
  let moved = false
  LOTS.map(lotView).forEach((lot) => {
    const old = before[lot.id]
    const body = markerBody(lot.id)
    if (body) {
      body.classList.remove('free', 'filling', 'full', 'outdated')
      body.classList.add(lot.status)
      if (flip(body.querySelector('.flip'), lot.free ?? '?')) wave(body)
      markers[lot.id].getElement().setAttribute('aria-label', lotLabel(lot))
    }
    moved ||= old.status !== lot.status
    const el = $(`#list .card[data-id="${lot.id}"]`)
    if (!el) return
    el.querySelector('.card-head .caption').textContent = `${lot.time}, ${age(lot.age)}`
    el.querySelector('.card-head .tag').outerHTML = lotTag(lot)
    const inside = el.querySelector('.card-body > div')
    const number = inside.querySelector('.big .flip')
    if (number && lot.free !== null) {
      flip(number, lot.free)
      inside.querySelector('.facts dd').textContent = lot.time
      const figure = inside.querySelector('.chart')
      if (!figure.matches(':hover, :focus-within')) figure.outerHTML = chart(lot)
    } else inside.innerHTML = lotBody(lot)
  })
  $('#summary').textContent = summary()
  if (moved && state.tab === 'parking' && state.status !== 'all') { render(); openChosen(true) }
  if (state.chosen?.kind === 'parking') drawDetail()
}
function wave(el) {
  if (calm.matches) return
  const ring = document.createElement('i')
  ring.className = 'wave'
  el.append(ring)
  Motion.animate(ring, { scale: [1, 2], opacity: [0.5, 0] }, { duration: 0.6, ease: 'easeOut' }).then(() => ring.remove())
}

// ---- Report form ----

let draft = null // the point the citizen has chosen

function openForm() {
  state.tab = 'hazards'
  state.chosen = null
  state.form = { category: 'ice', at: null, text: '', photo: null, errors: {} }
  render()
  openChosen()
  if (phone.matches) sheet.go('half')
}
function closeForm() {
  draft?.remove()
  draft = null
  state.form = null
  render()
}
function formView() {
  const f = state.form
  const error = (name) => (f.errors[name] ? `<p class="field-error" id="error-${name}">${f.errors[name]}</p>` : '')
  return `<div class="form">
    <fieldset><legend>Category</legend><div class="choices">${Object.entries(CATEGORIES).map(([id, c]) => `<button type="button" class="chip" data-category="${id}" aria-pressed="${f.category === id}">${icon(c.icon)}${c.name}</button>`).join('')}</div></fieldset>
    <div><span class="label">Place</span><div class="place ${f.errors.at ? 'bad' : ''}" data-place>${icon('map-pin')}<span class="${f.at ? '' : 'muted'}">${f.at ? `${f.at[0].toFixed(4)}, ${f.at[1].toFixed(4)}` : `${phone.matches ? 'Tap' : 'Click'} the map`}</span></div>${error('at')}</div>
    <div><label class="label" for="report-text">Description</label><textarea id="report-text" class="${f.errors.text ? 'bad' : ''}" placeholder="What happened, and what is dangerous" ${f.errors.text ? 'aria-invalid="true" aria-describedby="error-text"' : ''}>${f.text.replaceAll('<', '&lt;')}</textarea>${error('text')}</div>
    <div><span class="label">Photo <span class="muted">optional</span></span><label class="photo">${f.photo ? `<img src="${f.photo.url}" alt="">` : icon('image-plus')}<span>${f.photo ? f.photo.name.replaceAll('<', '&lt;') : 'JPEG or PNG, up to 5 MB'}</span><input class="visually-hidden" type="file" id="report-photo" accept="image/jpeg,image/png"></label>${error('photo')}</div>
    <footer>${requestButton('Send report', 'Sending', 'Sent', 'accent', 'data-send')}<button type="button" class="btn quiet" data-cancel>Cancel</button></footer></div>`
}
function redrawForm() {
  const top = $('#list').scrollTop
  $('#list').innerHTML = formView()
  $('#list').scrollTop = top
}
map.on('click', (e) => {
  if (!state.form) return
  state.form.at = [e.latlng.lat, e.latlng.lng]
  delete state.form.errors.at
  draft?.remove()
  draft = L.marker(e.latlng, { icon: L.divIcon({ className: 'mk-wrap', html: `<div class="mk draft">${icon('map-pin')}</div>`, iconSize: [44, 44] }), interactive: false, zIndexOffset: 3000 }).addTo(map)
  redrawForm()
})
async function sendReport(button) {
  const f = state.form
  f.errors = {}
  if (!f.at) f.errors.at = 'Choose a point on the map'
  if (!f.text.trim()) f.errors.text = 'Write what happened'
  if (f.errors.at || f.errors.text) {
    redrawForm()
    shake($('[data-send]'))
    if (f.errors.text) $('#report-text').focus({ preventScroll: Boolean(f.errors.at) })
    return
  }
  if (!(await send(button, fakeRequest))) return
  await new Promise((next) => setTimeout(next, 500)) // let the tick be seen
  if (state.form !== f) return
  const text = f.text.trim().replaceAll('<', '&lt;')
  const report = { id: `mine-${Date.now()}`, category: f.category, severity: 'medium', title: `${CATEGORIES[f.category].name}, your report`, text, date: `23 Oct, ${clockText(state.clock + 1)}`, from: 'You', at: f.at, status: 'pending', mine: true }
  HAZARDS.unshift(report)
  state.mine = true
  closeForm()
  addMarker('hazards', report, `<div class="mk mine">${icon(CATEGORIES[report.category].icon)}<span class="label">Pending</span></div>`, `${report.title}, pending`)
  Motion.animate(markerBody(report.id), calm.matches ? { opacity: [0, 1] } : { y: [-48, 0], opacity: [0, 1] }, SPRING)
}

// ---- Sheet on the phone ----

const sheet = {
  at: 'half',
  y: Motion.motionValue(0),
  run: null,
  snaps() {
    const height = $('#panel').offsetHeight
    return { full: 0, half: Math.max(0, height - (innerHeight * 0.5 - 64)), peek: height - 80 }
  },
  go(at, velocity = 0) {
    this.at = at
    $('#panel').dataset.at = at
    this.run?.stop()
    const target = this.snaps()[at]
    if (calm.matches) this.y.set(target)
    else this.run = Motion.animate(this.y, target, { ...SPRING, velocity })
  },
}
const sheetTop = () => $('#panel').offsetTop + sheet.snaps()[sheet.at]
sheet.y.on('change', (y) => { if (phone.matches) $('#panel').style.transform = `translateY(${y}px)` })

let drag = null
$('#panel').addEventListener('pointerdown', (e) => {
  if (!phone.matches || e.button > 0) return
  if (!e.target.closest('.head') && (sheet.at === 'full' || !e.target.closest('.list') || e.target.matches('textarea, input'))) return
  drag = { id: e.pointerId, from: e.clientY, start: sheet.y.get(), active: false, trail: [[e.timeStamp, e.clientY]] }
  sheet.run?.stop() // the finger catches a moving sheet
})
addEventListener('pointermove', (e) => {
  if (e.pointerId !== drag?.id) return
  const dy = e.clientY - drag.from
  if (!drag.active) {
    if (Math.abs(dy) < 8) return
    drag.active = true
    drag.from = e.clientY
    $('#panel').setPointerCapture(e.pointerId)
    return
  }
  drag.trail.push([e.timeStamp, e.clientY])
  drag.trail = drag.trail.filter(([t]) => e.timeStamp - t < 100)
  const { full, peek } = sheet.snaps()
  const y = drag.start + dy
  const over = y < full ? y - full : y > peek ? y - peek : 0
  sheet.y.set(over ? y - over + (over * 0.55 * 400) / (400 + 0.55 * Math.abs(over)) * 0.4 : y)
})
function release(e) {
  if (e.pointerId !== drag?.id) return
  const { active, trail } = drag
  drag = null
  if (!active) return sheet.go(sheet.at)
  // A drag is not a tap: drop the click that may follow at once, but never a later one.
  const drop = (click) => click.stopPropagation()
  addEventListener('click', drop, { capture: true })
  setTimeout(() => removeEventListener('click', drop, { capture: true }), 50)
  const [[t0, y0], [t1, y1]] = [trail[0], trail.at(-1)]
  const velocity = e.timeStamp - t1 > 80 || t1 === t0 ? 0 : ((y1 - y0) / (t1 - t0)) * 1000
  const landing = sheet.y.get() + (velocity / 1000) * (0.99 / (1 - 0.99)) // where the throw would stop
  const [at] = Object.entries(sheet.snaps()).reduce((best, s) => (Math.abs(s[1] - landing) < Math.abs(best[1] - landing) ? s : best))
  sheet.go(at, velocity)
}
addEventListener('pointerup', release)
addEventListener('pointercancel', release)
$('#grabber').addEventListener('click', () => sheet.go(sheet.at === 'half' ? 'full' : 'half'))
$('#list').addEventListener('wheel', (e) => { if (phone.matches && sheet.at !== 'full' && e.deltaY > 0) sheet.go('full') }, { passive: true })

function layout() {
  if (phone.matches) sheet.y.jump(sheet.snaps()[sheet.at]), ($('#panel').style.transform = `translateY(${sheet.snaps()[sheet.at]}px)`)
  else $('#panel').style.transform = ''
}
addEventListener('resize', layout)
phone.addEventListener('change', () => { render({ first: true }); openChosen(true); layout() })

// ---- Popovers: search and layers ----

function toggle(name, open = $(`#${name}`).hidden) {
  for (const other of ['search', 'layers']) {
    const show = other === name && open
    const box = $(`#${other}`)
    $(`#${other}-btn`).setAttribute('aria-expanded', show)
    if (show === !box.hidden) continue
    box.hidden = !show
    if (show) Motion.animate(box, calm.matches ? { opacity: [0, 1] } : { opacity: [0, 1], scale: [0.96, 1] }, { duration: 0.16, ease: [0.22, 1, 0.36, 1] })
  }
  if (name === 'search' && open) { $('#search-input').value = ''; find(''); $('#search-input').focus() }
}
function find(text) {
  const words = text.trim().toLowerCase()
  const all = [
    ...LOTS.map((x) => ({ kind: 'parking', id: x.id, name: x.name, note: 'Parking', icon: 'square-parking' })),
    ...HAZARDS.filter((x) => x.status === 'approved' || x.mine).map((x) => ({ kind: 'hazards', id: x.id, name: x.title, note: CATEGORIES[x.category].name, icon: CATEGORIES[x.category].icon })),
    ...EVENTS.filter((x) => x.status === 'approved').map((x) => ({ kind: 'events', id: x.id, name: x.name, note: x.place, icon: 'calendar-days' })),
  ]
  const hits = words ? all.filter((x) => `${x.name} ${x.note}`.toLowerCase().includes(words)) : []
  $('#search-results').innerHTML = hits.map((x) => `<li><button type="button" data-kind="${x.kind}" data-go="${x.id}">${icon(x.icon)}<span>${x.name}<span class="caption">${x.note}</span></span></button></li>`).join('') || (words ? '<li class="none">Nothing found</li>' : '')
}
$('#search-btn').addEventListener('click', () => toggle('search'))
$('#layers-btn').addEventListener('click', () => toggle('layers'))
$('#search-input').addEventListener('input', (e) => find(e.target.value))
$('#search-results').addEventListener('click', (e) => {
  const hit = e.target.closest('[data-go]')
  if (hit) { toggle('search', false); choose(hit.dataset.kind, hit.dataset.go) }
})
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return
  const open = ['search', 'layers'].find((name) => !$(`#${name}`).hidden)
  if (open) { toggle(open, false); $(`#${open}-btn`).focus() } else if (state.form) closeForm()
  else closeChosen()
})
map.on('mousedown', () => toggle('layers', false))
$('#layers').addEventListener('change', (e) => {
  const { name, checked } = e.target
  state.layers[name] = checked
  if (name === 'weather') { showAlert(checked); if (state.tab === 'weather') render() }
  else if (checked) { groups[name].addTo(map); openChosen() }
  else groups[name].remove()
})

let toastTimer
function toast(text) {
  $('#toast').textContent = text
  $('#toast').hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => ($('#toast').hidden = true), 4000)
}
let me
$('#locate').addEventListener('click', () => {
  if (!navigator.geolocation) return toast('This browser cannot find your location')
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      const at = [coords.latitude, coords.longitude]
      me?.remove()
      me = L.marker(at, { icon: L.divIcon({ className: 'mk-wrap', html: '<div class="me"></div>', iconSize: [28, 28] }), title: 'You are here' }).addTo(map)
      moveTo(at)
    },
    () => toast('Your location is off. Allow it in the browser settings.'),
    { timeout: 8000 },
  )
})

function showAlert(show) {
  const el = $('#alert')
  el.hidden = !show
  if (show) Motion.animate(el, calm.matches ? { opacity: [0, 1] } : { y: [-72, 0] }, calm.matches ? { duration: 0.16 } : SPRING)
}

// ---- Clicks ----

function switchTab(tab) {
  const again = state.tab === tab && !state.form
  if (state.form) closeForm()
  Object.assign(state, { tab, chosen: null, mine: false })
  render()
  openChosen()
  if (phone.matches) sheet.go(again && sheet.at !== 'peek' ? 'peek' : sheet.at === 'peek' ? 'half' : sheet.at)
}
$('#tabs').insertAdjacentHTML('beforeend', TABS.map((t) => `<button type="button" role="tab" data-tab="${t.id}">${t.name}</button>`).join(''))
$('#bottom-nav').innerHTML = TABS.map((t) => `<button type="button" data-tab="${t.id}"><span class="bubble">${icon(t.icon)}</span>${t.name}</button>`).join('')
$('#layers').innerHTML = TABS.map((t) => `<label class="switch"><span>${icon(t.icon)}${t.layer}</span><input type="checkbox" role="switch" name="${t.id}" checked></label>`).join('')
$('#alert').innerHTML = `${icon('wind')}<span class="text"><span class="long">Gusts up</span><span class="short">Up</span> to ${ALERT.gust} m/s from ${ALERT.from}</span><span class="more">Details</span>`
for (const [id, name] of Object.entries({ 'whole-city': 'map', 'new-report': 'plus', 'my-reports': 'inbox', moderation: 'shield-check', 'search-btn': 'search', 'layers-btn': 'layers', locate: 'locate-fixed', 'zoom-in': 'plus', 'zoom-out': 'minus' })) $(`#${id}`).innerHTML = icon(name)

for (const nav of ['#tabs', '#bottom-nav']) $(nav).addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) switchTab(b.dataset.tab) })
$('#tabs').addEventListener('keydown', (e) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
  if (!step) return
  const next = TABS[(TABS.findIndex((t) => t.id === state.tab) + step + TABS.length) % TABS.length].id
  switchTab(next)
  $(`#tabs [data-tab="${next}"]`).focus()
})
$('#alert').addEventListener('click', () => { switchTab('weather'); if (phone.matches) sheet.go('half') })
$('#whole-city').addEventListener('click', () => wholeCity())
$('#zoom-in').addEventListener('click', () => map.zoomIn())
$('#zoom-out').addEventListener('click', () => map.zoomOut())
$('#new-report').addEventListener('click', () => (state.form ? closeForm() : openForm()))
$('#my-reports').addEventListener('click', () => { if (state.form) closeForm(); Object.assign(state, { tab: 'hazards', chosen: null, mine: !(state.tab === 'hazards' && state.mine) }); render(); openChosen() })
$('#detail').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeChosen() })

$('#filters').addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  if (b.dataset.status) state.status = b.dataset.status
  if ('mine' in b.dataset) state.mine = !state.mine
  refilter()
})
$('#filters').addEventListener('change', (e) => { state[e.target.dataset.filter] = e.target.value; refilter() })
function refilter() {
  const focus = document.activeElement?.dataset
  render()
  if (!$(`#list [data-id="${state.chosen?.id}"]`)) state.chosen = null
  openChosen(true)
  const again = focus?.status ? `[data-status="${focus.status}"]` : focus?.filter ? `[data-filter="${focus.filter}"]` : focus && 'mine' in focus ? '[data-mine]' : null
  if (again) $(`#filters ${again}`)?.focus()
}
$('#list').addEventListener('click', async (e) => {
  const b = e.target.closest('button')
  if (!b) return
  const d = b.dataset
  if (b.matches('.card-head')) {
    const { id, kind } = b.closest('.card').dataset
    state.chosen?.id === id ? closeChosen() : choose(kind, id)
  } else if ('report' in d) openForm()
  else if ('cancel' in d) closeForm()
  else if ('send' in d) sendReport(b)
  else if ('reset' in d) { Object.assign(state, { status: 'all', category: 'all', severity: 'all' }); refilter() }
  else if (d.category) { state.form.category = d.category; redrawForm(); $(`[data-category="${d.category}"]`).focus() }
  else if ('retry' in d && (await send(b, fakeRequest))) { state.mode = 'ready'; render(); openChosen(true) }
})
$('#list').addEventListener('input', (e) => { if (e.target.id === 'report-text') state.form.text = e.target.value })
$('#list').addEventListener('change', (e) => {
  if (e.target.id !== 'report-photo') return
  const [file] = e.target.files
  if (!file) return
  const wrong = !['image/jpeg', 'image/png'].includes(file.type) ? 'Choose a JPEG or PNG file' : file.size > 5e6 ? 'Choose a photo smaller than 5 MB' : null
  state.form.photo = wrong ? null : { name: file.name, url: URL.createObjectURL(file) }
  if (wrong) state.form.errors.photo = wrong
  else delete state.form.errors.photo
  redrawForm()
})
for (const [type, near] of [['pointerover', true], ['pointerout', false]])
  $('#list').addEventListener(type, (e) => { const c = e.target.closest('.card'); if (c && e.pointerType === 'mouse') markerBody(c.dataset.id)?.classList.toggle('near', near) })

// ---- States for the review: open index.html?controls ----

if (new URLSearchParams(location.search).has('controls')) {
  const box = document.createElement('div')
  box.className = 'mock'
  box.innerHTML = '<p class="caption muted">Only in the mockup</p>' + ['New reading', 'Camera stops', 'Loading', 'Error', 'Ready'].map((n) => `<button type="button" class="chip">${n}</button>`).join('')
  document.body.append(box)
  box.addEventListener('click', (e) => {
    const name = e.target.closest('button')?.textContent
    if (name === 'New reading') tick()
    if (name === 'Camera stops') { byId(LOTS, 'khan-shatyr').until = state.clock; tick(15) }
    if (['Loading', 'Error', 'Ready'].includes(name)) { state.mode = name.toLowerCase(); render(); openChosen(true) }
  })
}

// ---- Start ----

render({ first: true })
layout()
wholeCity(false)
drawMarkers()
setTimeout(() => {
  state.mode = 'ready'
  render({ first: true })
  reveal($('#list').children)
  if (!phone.matches) { state.chosen = { kind: 'parking', id: 'khan-shatyr' }; openChosen() }
  showAlert(true)
}, 500)
setInterval(tick, 12000) // a real camera gives a frame every 5 minutes, the mockup every 12 seconds
