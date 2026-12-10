import { afterEach, describe, expect, it, vi } from 'vitest'
import { annotate, PREVIEW_FOCUS, resolveClick, startClickToEdit } from '../clickToEdit'
import { collectTexts } from '@/content/fieldMatch'

const CONTENTS = [
  [
    'home',
    {
      hero: {
        title_lead: 'Kami',
        title_tail: 'membangun produk.',
        lede: 'Studio _kecil_ enam orang.',
      },
      flow: { items: [{ title: 'Tulis pesan' }] },
    },
  ],
  ['global', { footer: { explore_title: 'Jelajah' } }],
]
const entries = CONTENTS.flatMap(([key, content]) => collectTexts(key, content))

function render() {
  document.body.innerHTML = `
    <h1 id="h">Kami <span class="thin">tumbuh</span> membangun produk.</h1>
    <p id="lede">Studio <span class="thin">kecil</span> enam orang.</p>
    <ol><li><b id="step"><i>1</i>Tulis pesan</b></li></ol>
    <footer><h2 id="foot"><span id="inner">Jelajah</span></h2></footer>
    <a id="link" href="/team">Tim</a>`
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('annotate', () => {
  it('menandai elemen terdalam yang teksnya sama dengan isian', () => {
    render()
    annotate(document, entries)
    const field = (id) => document.getElementById(id).getAttribute('data-cms-field')
    expect(field('lede')).toBe('home:hero.lede')
    expect(field('step')).toBe('home:flow.items.0.title')
    expect(field('inner')).toBe('global:footer.explore_title')
    expect(field('foot')).toBeNull() // induk dengan teks yang sama tidak ditandai lagi
    expect(field('h')).toBeNull() // judul gabungan beberapa isian ditangani saat klik
    expect(field('link')).toBeNull()
  })

  it('tanda lama dibersihkan saat teks berubah', () => {
    render()
    annotate(document, entries)
    document.getElementById('lede').textContent = 'Teks lain'
    annotate(document, entries)
    expect(document.getElementById('lede').hasAttribute('data-cms-field')).toBe(false)
  })
})

describe('resolveClick', () => {
  it('mengutamakan potongan teks yang diklik, lalu elemen bertanda, lalu potongan teks panjang', () => {
    render()
    annotate(document, entries)
    const h1 = document.getElementById('h')
    expect(resolveClick(h1, h1.firstChild, entries)).toMatchObject({ path: 'hero.title_lead' })
    expect(resolveClick(h1, h1.lastChild, entries)).toMatchObject({ path: 'hero.title_tail' })

    const lede = document.getElementById('lede')
    expect(resolveClick(lede, lede.firstChild, entries)).toEqual({
      key: 'home',
      path: 'hero.lede',
    })
    const link = document.getElementById('link')
    expect(resolveClick(link, link.firstChild, entries)).toBeNull()
  })
})

describe('startClickToEdit', () => {
  function fakeWin() {
    return {
      document,
      location: { origin: 'http://localhost' },
      parent: { postMessage: vi.fn() },
      MutationObserver,
      requestAnimationFrame: (cb) => setTimeout(cb),
      cancelAnimationFrame: clearTimeout,
    }
  }

  it('klik teks CMS mengirim jalurnya ke editor dan tidak menjalankan tautan', async () => {
    render()
    const win = fakeWin()
    const stop = startClickToEdit(win, () => CONTENTS)
    await new Promise((resolve) => setTimeout(resolve))

    const step = document.getElementById('step')
    const event = new MouseEvent('click', { bubbles: true, cancelable: true })
    step.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(win.parent.postMessage).toHaveBeenCalledWith(
      { type: PREVIEW_FOCUS, key: 'home', path: 'flow.items.0.title' },
      'http://localhost',
    )

    const link = new MouseEvent('click', { bubbles: true, cancelable: true })
    document.getElementById('link').dispatchEvent(link)
    expect(link.defaultPrevented).toBe(false)
    expect(win.parent.postMessage).toHaveBeenCalledTimes(1)
    stop()
  })

  it('teks yang muncul belakangan ikut ditandai', async () => {
    document.body.innerHTML = '<main></main>'
    const stop = startClickToEdit(fakeWin(), () => CONTENTS)
    document.querySelector('main').innerHTML = '<p id="late">Jelajah</p>'
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(document.getElementById('late').getAttribute('data-cms-field')).toBe(
      'global:footer.explore_title',
    )
    stop()
  })
})
