import { describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { getDefaults, getPage } from '@/content'
import { compareContent, formatValue } from '@/content/compare'
import { clone } from '@/content/diff'

const home = () => clone(getDefaults('home'))

describe('compareContent', () => {
  it('revisi yang sama dengan draf tidak menghasilkan perbedaan', () => {
    expect(compareContent('home', {}, home())).toEqual([])
  })

  it('hanya isian yang berbeda, dengan label seksi dan isian, sebelum dan sesudah', () => {
    const current = home()
    current.hero.lede = 'Draf baru'
    current.stack.items = ['Vue 3']
    const rows = compareContent('home', { hero: { lede: 'Versi lama' } }, current)

    expect(rows).toEqual([
      {
        path: 'hero.lede',
        sectionLabel: 'Hero',
        label: 'Kalimat pembuka',
        before: 'Versi lama',
        after: 'Draf baru',
      },
      {
        path: 'stack.items',
        sectionLabel: 'Teknologi berjalan',
        label: 'Teknologi',
        before: getDefaults('home').stack.items,
        after: ['Vue 3'],
      },
    ])
  })

  it('isian yang tidak ada di revisi dibandingkan dengan nilai bawaan', () => {
    const current = home()
    current.hero.title_lead = 'Kita'
    const [row] = compareContent('home', { hero: { lede: getDefaults('home').hero.lede } }, current)
    expect(row).toMatchObject({ path: 'hero.title_lead', before: 'Kami', after: 'Kita' })
  })

  it('Susunan seksi ikut dibandingkan, tetapi urutan yang setara tidak dihitung berbeda', () => {
    const current = home()
    current.layout = { order: ['stack', 'members'], hidden: ['featured'] }
    const [row] = compareContent('home', {}, current)
    expect(row).toMatchObject({ path: 'layout', label: 'Susunan seksi', after: current.layout })

    // Layout tersimpan yang tidak lengkap dirapikan dulu, jadi tidak muncul sebagai perbedaan.
    const same = home()
    same.layout = { order: ['members'], hidden: [] }
    expect(compareContent('home', {}, same)).toEqual([])
  })

  it('halaman tanpa susunan seksi tidak membandingkan layout', () => {
    const current = clone(getDefaults('global'))
    expect(compareContent('global', { layout: { order: ['x'] } }, current)).toEqual([])
  })

  it('bekerja dengan form reaktif', () => {
    const current = reactive(home())
    current.hero.since = 2025
    expect(compareContent('home', {}, current).map((row) => row.path)).toEqual(['hero.since'])
  })
})

describe('formatValue', () => {
  it('teks, angka, dan kosong', () => {
    expect(formatValue('Halo')).toBe('Halo')
    expect(formatValue('')).toBe('(kosong)')
    expect(formatValue(null)).toBe('(kosong)')
    expect(formatValue(2024)).toBe('2024')
    expect(formatValue([])).toBe('(kosong)')
  })

  it('daftar teks digabung dengan koma', () => {
    expect(formatValue(['Vue', 'Laravel'])).toBe('Vue, Laravel')
  })

  it('daftar objek diringkas: jumlah item dan judulnya', () => {
    expect(formatValue([{ title: 'Riset' }, { title: '', text: 'Tanpa judul' }])).toBe(
      '2 item: Riset, Tanpa judul',
    )
  })

  it('menu navigasi memakai label dan menandai yang disembunyikan', () => {
    const items = [
      { route: 'about', label: 'Tentang', visible: true },
      { route: 'team', label: 'Tim', visible: false },
    ]
    expect(formatValue(items)).toBe('Tentang, Tim (disembunyikan)')
  })

  it('gambar menampilkan teks alternatif dan alamatnya', () => {
    expect(formatValue({ url: '/a.jpg', alt: 'Foto tim' })).toBe('Foto tim (/a.jpg)')
    expect(formatValue({ url: '/a.jpg', alt: '' })).toBe('/a.jpg')
    expect(formatValue({ url: '', alt: '' })).toBe('(kosong)')
  })

  it('susunan seksi memakai nama seksi, urut, dan menandai yang disembunyikan', () => {
    const { sections } = getPage('home')
    expect(formatValue({ order: ['stack', 'members'], hidden: ['members'] }, sections)).toBe(
      'Teknologi berjalan, Pita anggota (disembunyikan)',
    )
  })
})
