// Small helpers around the Motion library. Every spring starts from what is on the
// screen now, so a new action can always interrupt the old one.
const SPRING = { type: 'spring', stiffness: 380, damping: 34 }
const calm = matchMedia('(prefers-reduced-motion: reduce)')

/** Move the black plate of a tab row to the chosen tab. */
function movePlate(tabs, index, instantly) {
  const plate = tabs.querySelector('.plate')
  const x = `${index * 100}%`
  plate.motion?.stop()
  if (instantly || calm.matches) plate.style.transform = `translateX(${x})`
  else plate.motion = Motion.animate(plate, { x }, SPRING)
}

/** Open or close the body of a card from its present height. */
function setOpen(card, open, instantly) {
  const body = card.querySelector('.card-body')
  card.classList.toggle('open', open)
  card.querySelector('.card-head').setAttribute('aria-expanded', open)
  body.inert = !open
  body.motion?.stop()
  if (instantly || calm.matches) {
    body.style.height = open ? 'auto' : '0px'
    return
  }
  const from = body.offsetHeight
  const to = open ? body.firstElementChild.offsetHeight : 0
  body.motion = Motion.animate(body, { height: [`${from}px`, `${to}px`] }, SPRING)
  body.motion.then(() => { if (open && card.classList.contains('open')) body.style.height = 'auto' })
}

/** Turn a number over. Nothing moves when the value is the same. */
function flip(el, value) {
  const text = String(value)
  const now = el.querySelector('.now')
  if (now?.textContent === text) return false
  el.querySelectorAll('.old').forEach((old) => old.remove())
  if (!now || calm.matches) {
    el.innerHTML = `<span class="now">${text}</span>`
    return Boolean(now)
  }
  now.className = 'old'
  const next = document.createElement('span')
  next.className = 'now'
  next.textContent = text
  el.append(next)
  Motion.animate(now, { y: ['0%', '-100%'], opacity: [1, 0] }, SPRING).then(() => now.remove())
  Motion.animate(next, { y: ['100%', '0%'], opacity: [0, 1] }, SPRING)
  return true
}

/** One short shake for an error. */
function shake(el) {
  if (!calm.matches) Motion.animate(el, { x: [0, -6, 5, -3, 0] }, { duration: 0.28 })
}

/** Cards of a list appear one after another, at most six and only on the first load. */
function reveal(items) {
  ;[...items].slice(0, 6).forEach((item, i) => {
    const from = calm.matches ? { opacity: [0, 1] } : { opacity: [0, 1], y: [8, 0] }
    Motion.animate(item, from, { duration: 0.24, delay: i * 0.03, ease: [0.22, 1, 0.36, 1] })
  })
}

/** The markup of a button that talks to the server. */
function requestButton(label, busy, done, className = '', attrs = '') {
  return `<button type="button" class="btn ${className}" data-state="idle" ${attrs}><span class="btn-states">
    <span class="s-idle">${label}</span>
    <span class="s-busy spin" aria-hidden="true">${icon('loader-circle')}${busy}</span>
    <span class="s-done" aria-hidden="true">${icon('check')}${done}</span>
    <span class="s-error" aria-hidden="true">Try again</span></span></button>`
}

/** Idle, busy, done or error. Success shows only after the answer of the server. */
async function send(button, request) {
  if (['busy', 'done'].includes(button.dataset.state)) return false
  button.dataset.state = 'busy'
  button.setAttribute('aria-busy', 'true')
  try {
    await request()
    button.dataset.state = 'done'
    return true
  } catch {
    button.dataset.state = 'error'
    shake(button)
    return false
  } finally {
    button.removeAttribute('aria-busy')
  }
}

/** The mockup has no server. This stands in for one and fails when the browser is offline. */
function fakeRequest() {
  return new Promise((ok, fail) => setTimeout(navigator.onLine ? ok : fail, 700))
}
