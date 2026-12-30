// Navigasi bersama semua slide: panah / PageUp / PageDown / Spasi, N catatan pembicara, F layar penuh.
document.body.insertAdjacentHTML(
  'beforeend',
  `<nav class="controls" aria-label="Navigasi slide">
    <a href="index.html">Daftar</a>
    <button type="button" id="previous">Sebelumnya</button>
    <output id="position" aria-live="polite"></output>
    <button type="button" id="next">Berikutnya</button>
    <button type="button" id="notes" aria-pressed="false">Catatan (N)</button>
  </nav>`,
)

const slides = [...document.querySelectorAll('.slide')]
const previous = document.querySelector('#previous')
const next = document.querySelector('#next')
const notes = document.querySelector('#notes')
const position = document.querySelector('#position')
let current = 0

function show(index) {
  current = Math.max(0, Math.min(index, slides.length - 1))
  slides.forEach((slide, offset) => {
    slide.hidden = offset !== current
  })
  previous.disabled = current === 0
  next.disabled = current === slides.length - 1
  position.textContent = `${current + 1} / ${slides.length}`
  history.replaceState(null, '', `#${slides[current].id}`)
  window.scrollTo(0, 0)
}

function toggleNotes() {
  notes.setAttribute('aria-pressed', document.body.classList.toggle('show-notes'))
}

const KEYS = {
  ArrowRight: () => show(current + 1),
  PageDown: () => show(current + 1),
  ' ': () => show(current + 1),
  ArrowLeft: () => show(current - 1),
  PageUp: () => show(current - 1),
  Home: () => show(0),
  End: () => show(slides.length - 1),
  n: toggleNotes,
  f: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()),
}

previous.addEventListener('click', () => show(current - 1))
next.addEventListener('click', () => show(current + 1))
notes.addEventListener('click', toggleNotes)
document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  // Spasi pada tombol yang terfokus tetap menekan tombol itu.
  if (event.key === ' ' && event.target.closest('button, a')) return
  const action = KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key]
  if (!action) return
  event.preventDefault()
  action()
})

const fromHash = () => slides.findIndex((slide) => `#${slide.id}` === location.hash)
window.addEventListener('hashchange', () => show(fromHash()))
show(fromHash())
