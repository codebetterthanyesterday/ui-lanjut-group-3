import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes } from '@/router/routes'
import AboutView from '../AboutView.vue'
import { getDefaults } from '@/content'
import { resetPageContent } from '@/composables/usePageContent'

const ABOUT = getDefaults('about')

async function mountAbout() {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push('/about')
  await router.isReady()
  return mount(AboutView, { global: { plugins: [router] } })
}

describe('AboutView', () => {
  beforeEach(() => resetPageContent())

  it('breadcrumb Beranda > Tentang dari meta rute', async () => {
    const wrapper = await mountAbout()
    const crumbs = wrapper.find('.crumbs')

    expect(crumbs.find('a').attributes('href')).toBe('/')
    expect(crumbs.find('[aria-current="page"]').text()).toBe('Tentang')
  })

  it('judul halaman dan manifesto tampil', async () => {
    const wrapper = await mountAbout()
    expect(wrapper.find('h1.ptitle').text()).toBe('Tentangkami.')
    expect(wrapper.find('.manifesto').text()).toContain('pertanyaan')
  })

  it('menampilkan manifesto dari konten terbit CMS', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url) =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              data: String(url).endsWith('/pages/about')
                ? {
                    key: 'about',
                    content: { intro: { manifesto: 'Kami merancang bersama pengguna.' } },
                  }
                : [],
            }),
          ),
        ),
      ),
    )

    try {
      const wrapper = await mountAbout()
      await flushPromises()

      expect(wrapper.find('.manifesto').text()).toBe('Kami merancang bersama pengguna.')
      wrapper.unmount()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('nilai dan tahap kerja dirender dari nilai bawaan, perjalanan kosong tidak tampil', async () => {
    const wrapper = await mountAbout()

    expect(wrapper.findAll('.val h3').map((h) => h.text())).toEqual(
      ABOUT.values.items.map((v) => v.title),
    )
    expect(wrapper.findAll('.step')).toHaveLength(4)
    expect(wrapper.findAll('.step')[3].classes()).toContain('dark')
    expect(ABOUT.timeline.items).toEqual([])
    expect(wrapper.find('.yr-i').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Perjalanan')
  })
})

describe('AboutView dengan konten CMS', () => {
  beforeEach(() => resetPageContent())
  afterEach(() => vi.unstubAllGlobals())

  function serve(content) {
    const fetchMock = vi.fn((url) =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            data: String(url).endsWith('/pages/about') ? { key: 'about', content } : [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    )
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  it('foto tim, nilai, tahap, dan perjalanan mengikuti konten terbit', async () => {
    serve({
      intro: { title: 'Siapa', title_thin: 'kami?', manifesto: 'Kami _tumbuh_ bersama.' },
      team_photo: { image: { url: '/images/tim.jpg', alt: 'Enam orang' }, caption: 'Kampus, 2026' },
      values: { items: [{ title: 'Jujur', text: null, shape: 'triangle', tone: 'lime' }] },
      steps: {
        note: '',
        items: ['A', 'B', 'C', 'D', 'E'].map((title) => ({ title, text: '' })),
      },
      timeline: {
        title: 'Jejak',
        title_thin: 'langkah',
        items: [{ year: '2023', title: 'Mulai' }],
      },
    })
    const wrapper = await mountAbout()
    await flushPromises()

    expect(wrapper.find('h1.ptitle').text()).toBe('Siapakami?')
    expect(wrapper.find('.manifesto .thin').text()).toBe('tumbuh')
    expect(wrapper.find('.team-photo img').attributes()).toMatchObject({
      src: '/images/tim.jpg',
      alt: 'Enam orang',
    })
    expect(wrapper.find('.team-photo figcaption').text()).toBe('Kampus, 2026')
    expect(wrapper.findAll('.val h3').map((h) => h.text())).toEqual(['Jujur'])
    expect(wrapper.find('#about-values').text()).toContain('Nilai')
    // Tahap kelima memakai ulang warna tahap pertama.
    expect(wrapper.findAll('.step')[4].classes()).toContain('lime')
    expect(wrapper.find('.steps').element.previousElementSibling.querySelector('.note')).toBeNull()
    expect(wrapper.findAll('.sec-t h2')[1].text()).toBe('Jejaklangkah')
    expect(wrapper.find('.yr-i p').exists()).toBe(false)
  })

  it('daftar yang dikosongkan menyembunyikan seksinya', async () => {
    serve({ values: { items: [] }, steps: { items: [] }, timeline: { items: [] } })
    const wrapper = await mountAbout()
    await flushPromises()

    expect(wrapper.find('.vals').exists()).toBe(false)
    expect(wrapper.find('.steps').exists()).toBe(false)
    expect(wrapper.find('.years').exists()).toBe(false)
    expect(wrapper.find('.team-photo').exists()).toBe(true)
  })
})

describe('TeamPhoto', () => {
  it('tanpa foto: kolase avatar anggota dari API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              data: [
                { slug: 'a', name: 'Ana Bela' },
                { slug: 'b', name: 'Budi' },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        ),
      ),
    )
    const wrapper = await mountAbout()
    await flushPromises()

    expect(wrapper.findAll('.team-photo .collage .av')).toHaveLength(2)
    expect(wrapper.find('.team-photo figcaption').text()).toBe(ABOUT.team_photo.caption)
    vi.unstubAllGlobals()
  })

  it('dengan src: menampilkan foto asli', async () => {
    const TeamPhoto = (await import('@/components/public/TeamPhoto.vue')).default
    const wrapper = mount(TeamPhoto, { props: { src: '/images/tim.jpg', alt: 'Tim' } })

    expect(wrapper.find('img').attributes('src')).toBe('/images/tim.jpg')
    expect(wrapper.find('.collage').exists()).toBe(false)
  })
})
