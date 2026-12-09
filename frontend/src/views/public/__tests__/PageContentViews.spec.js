import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '@/router/routes'
import { resetPageContent } from '@/composables/usePageContent'
import { resetBreadcrumbLabel } from '@/composables/useBreadcrumb'
import { fillText, splitText } from '@/content/text'
import { resetMessagesState } from '@/composables/useMessages'
import NotFoundView from '../../NotFoundView.vue'
import MemberDetailView from '../MemberDetailView.vue'
import ProjectDetailView from '../ProjectDetailView.vue'
import ProjectsView from '../ProjectsView.vue'
import TeamView from '../TeamView.vue'
import ContactTicketView from '../ContactTicketView.vue'
import ContactView from '../ContactView.vue'
import MessagesView from '../MessagesView.vue'

// E9-09 & E9-10: teks halaman Tim, Karya, detail anggota & proyek, dan 404 datang dari konten CMS.

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const MEMBERS = [
  { slug: 'fathin', name: 'Fathin Abrar', role: 'Frontend', tone: 'blue', available: true },
  { slug: 'yudi', name: 'Yudi Pratama', role: 'UI', tone: 'sage', available: false },
]

/** API tiruan: konten CMS per halaman + data anggota/proyek. */
function serve(pages, { data = [], status = 200 } = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url) => {
      const key = String(url).match(/\/pages\/([\w-]+)$/)?.[1]
      if (key) return Promise.resolve(json(200, { data: { key, content: pages[key] ?? {} } }))
      return Promise.resolve(json(status, status === 200 ? { data, meta: { total: 2 } } : {}))
    }),
  )
}

async function mountAt(component, path, props = {}) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const wrapper = mount(component, { props, global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  localStorage.clear()
  resetPageContent()
  resetMessagesState()
  resetBreadcrumbLabel()
})
afterEach(() => vi.unstubAllGlobals())

describe('penanda teks', () => {
  it('fillText mengganti penanda yang dikenal saja', () => {
    expect(fillText('Hubungi {nama} ({kota})', { nama: 'Fathin' })).toBe('Hubungi Fathin ({kota})')
  })

  it('splitText memecah teks di sekitar penanda', () => {
    expect(splitText('Alamat {alamat} salah.', 'alamat')).toEqual({
      before: 'Alamat ',
      after: ' salah.',
      found: true,
    })
    expect(splitText('Tanpa penanda.', 'alamat').found).toBe(false)
  })
})

describe('TeamView', () => {
  it('judul bawaan berubah otomatis sesuai jumlah anggota', async () => {
    serve({}, { data: MEMBERS })
    const wrapper = await mountAt(TeamView, '/team')

    expect(wrapper.find('h1.ptitle').text()).toBe('Duaorang.')
  })

  it('judul, pembuka, dan teks status dari CMS dipakai apa adanya', async () => {
    serve(
      { team: { intro: { title: 'Kru', title_thin: 'studio.', lede: 'Kenalan dulu.' } } },
      { data: MEMBERS },
    )
    const wrapper = await mountAt(TeamView, '/team')

    expect(wrapper.find('h1.ptitle').text()).toBe('Krustudio.')
    expect(wrapper.find('.psub p').text()).toBe('Kenalan dulu. 1 sedang menerima proyek baru.')
  })

  it('teks kosong dari CMS dipakai di keadaan kosong', async () => {
    serve({ team: { states: { empty_title: 'Tim sedang dibentuk' } } }, { data: [] })
    const wrapper = await mountAt(TeamView, '/team')

    expect(wrapper.text()).toContain('Tim sedang dibentuk')
  })
})

describe('ProjectsView', () => {
  it('judul, pembuka, kotak cari, dan label filter dari CMS', async () => {
    serve(
      {
        projects: {
          intro: { title: 'Portofolio', title_thin: 'terbaru.', lede: 'Pilihan karya tim.' },
          filter: { search_placeholder: 'Cari karya', all_label: 'Seluruhnya' },
        },
      },
      { data: [{ slug: 'a', title: 'A', category: 'web', year: 2025 }] },
    )
    const wrapper = await mountAt(ProjectsView, '/projects')

    expect(wrapper.find('h1.ptitle').text()).toBe('Portofolioterbaru.')
    expect(wrapper.find('.psub p').text()).toBe('Pilihan karya tim.')
    expect(wrapper.find('input[type="search"]').attributes('placeholder')).toBe('Cari karya')
    expect(wrapper.text()).toContain('Seluruhnya')
  })

  it('tanpa pembuka dari CMS, jumlah proyek terbit tetap dihitung otomatis', async () => {
    serve({}, { data: [{ slug: 'a', title: 'A', category: 'web', year: 2025 }] })
    const wrapper = await mountAt(ProjectsView, '/projects')

    expect(wrapper.find('.psub p').text()).toContain('2 proyek terbit')
  })
})

describe('halaman detail tidak ditemukan', () => {
  const notFound = {
    not_found: { title: 'Belum ada di sini', text: 'Tautan “{slug}” salah.', button: 'Pulang' },
  }

  it('detail anggota: judul, kalimat dengan {slug}, dan tombol dari CMS', async () => {
    serve({ 'member-detail': notFound }, { status: 404 })
    const wrapper = await mountAt(MemberDetailView, '/team/siapa', { slug: 'siapa' })

    expect(wrapper.find('.nf h1').text()).toBe('Belum ada di sini')
    expect(wrapper.find('.nf-text').text()).toBe('Tautan “siapa” salah.')
    expect(wrapper.find('.nf a').text()).toContain('Pulang')
  })

  it('detail proyek: judul, kalimat dengan {slug}, dan tombol dari CMS', async () => {
    serve({ 'project-detail': notFound }, { status: 404 })
    const wrapper = await mountAt(ProjectDetailView, '/projects/apa', { slug: 'apa' })

    expect(wrapper.find('h1').text()).toBe('Belum ada di sini')
    expect(wrapper.find('.nf-text').text()).toBe('Tautan “apa” salah.')
  })
})

describe('MemberDetailView', () => {
  it('label tab, judul blok, dan tombol hubungi dengan {nama} dari CMS', async () => {
    serve(
      {
        'member-detail': {
          labels: {
            about_tab: 'Profil',
            skills: 'Kemampuan',
            contact_button: 'Ajak {nama} ngobrol',
          },
        },
      },
      {
        data: {
          ...MEMBERS[0],
          skills: [{ name: 'Vue', level: 80 }],
          socials: {},
          projects: [],
          experiences: [],
        },
      },
    )
    const wrapper = await mountAt(MemberDetailView, '/team/fathin', { slug: 'fathin' })

    expect(wrapper.find('[role="tab"]').text()).toContain('Profil')
    expect(wrapper.text()).toContain('Kemampuan')
    expect(wrapper.text()).toContain('Ajak Fathin ngobrol')
  })
})

describe('NotFoundView', () => {
  it('kode, judul, kalimat dengan alamat, dan tombol dari CMS', async () => {
    serve({
      'not-found': {
        message: {
          code: '404!',
          title: 'Nyasar?',
          text: 'Tidak ada {alamat} di sini.',
          button: 'Pulang',
        },
      },
    })
    const wrapper = await mountAt(NotFoundView, '/tidak-ada')

    expect(wrapper.find('.code').text()).toBe('404!')
    expect(wrapper.find('h1').text()).toBe('Nyasar?')
    expect(wrapper.find('p:not(.code)').text()).toBe('Tidak ada /tidak-ada di sini.')
    expect(wrapper.find('code').text()).toBe('/tidak-ada')
    expect(wrapper.find('a').text()).toContain('Pulang')
  })
})

describe('Kontak & Pesan saya (E9-10)', () => {
  const contact = {
    intro: { title: 'Ayo', title_thin: 'ngobrol.', lede: 'Balasan dalam sehari.' },
    form: {
      greeting: 'Hai',
      name_lead: 'aku',
      name_placeholder: 'namamu',
      send: 'Kirimkan',
      cancel: 'Nanti saja',
      ring: 'KIRIM ·',
      unavailable: '{nama} lagi sibuk, pesan masuk ke {tim}.',
    },
    flow: { items: [{ title: 'Masuk', text: '' }, { title: 'Dibaca' }] },
    ticket: { title: 'Sip, terkirim', home_button: 'Pulang', error_title: 'Tiket hilang' },
    messages: { title: 'Kotak', title_thin: 'pesanku.', lede: '', empty_title: 'Masih sepi' },
  }

  it('judul, kalimat form, tombol, dan alur Kontak dari CMS', async () => {
    serve({ contact }, { data: MEMBERS })
    const wrapper = await mountAt(ContactView, '/contact/yudi', { slug: 'yudi' })

    expect(wrapper.find('h1').text()).toBe('Ayongobrol.')
    expect(wrapper.text()).toContain('Balasan dalam sehari.')
    expect(wrapper.find('.sentence').text()).toMatch(/^Hai/)
    expect(wrapper.find('.sentence').text()).toContain('aku')
    expect(wrapper.find('#c-name').attributes('placeholder')).toBe('namamu')
    expect(wrapper.find('.sendbtn').text()).toContain('Kirimkan')
    expect(wrapper.find('.cancel').text()).toBe('Nanti saja')
    expect(wrapper.find('.to-note').text()).toBe(
      "Yudi Pratama lagi sibuk, pesan masuk ke 3's Studio.",
    )
    const steps = wrapper.findAll('.flow3 > div')
    expect(steps.map((step) => step.find('b').text())).toEqual(['1Masuk', '2Dibaca'])
    expect(steps[0].find('p').exists()).toBe(false)
  })

  it('tiket terkirim dan keadaan tiket tidak ada memakai teks CMS', async () => {
    serve({ contact }, { data: { reference: 'MSG-26-0001', need: 'Website', status: 'sent' } })
    const ticket = await mountAt(ContactTicketView, '/contact/tiket/MSG-26-0001', {
      refCode: 'MSG-26-0001',
    })
    expect(ticket.find('h1').text()).toBe('Sip, terkirim')
    expect(ticket.text()).toContain('Pulang')
    // Isian yang tidak diubah tetap memakai bawaan.
    expect(ticket.text()).toContain('Lihat pesan saya')

    resetMessagesState()
    serve({ contact }, { status: 404 })
    const missing = await mountAt(ContactTicketView, '/contact/tiket/MSG-00', { refCode: 'MSG-00' })
    expect(missing.text()).toContain('Tiket hilang')
  })

  it('Pesan saya: judul, kalimat kosong disembunyikan, dan keadaan kosong dari CMS', async () => {
    serve({ contact })
    const wrapper = await mountAt(MessagesView, '/messages')
    expect(wrapper.find('h1').text()).toBe('Kotakpesanku.')
    expect(wrapper.find('.psub p').exists()).toBe(false)
    expect(wrapper.text()).toContain('Masih sepi')
  })
})
