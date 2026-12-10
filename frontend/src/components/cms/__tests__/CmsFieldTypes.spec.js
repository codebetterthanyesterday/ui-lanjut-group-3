// Komponen isian CMS selain teks biasa (E9-17): v-model tiap jenis isian bekerja dua arah.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import CmsField from '../CmsField.vue'
import { image, list, members, nav, number, select, text } from '@/content/fields'

function mountField(field, value, defaultValue = value) {
  const model = ref(value)
  const wrapper = mount(CmsField, {
    props: {
      field,
      path: 'seksi.isian',
      defaultValue,
      errors: {},
      modelValue: model.value,
      'onUpdate:modelValue': async (next) => {
        model.value = next
        await wrapper.setProps({ modelValue: next })
      },
    },
    attachTo: document.body,
  })
  return { wrapper, model }
}

const json = (body) =>
  new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      json({
        data: [
          { slug: 'fathin', name: 'Fathin', tone: 'blue' },
          { slug: 'yudi', name: 'Yudi', tone: 'sage' },
          { slug: 'adam', name: 'Adam', tone: 'lime' },
        ],
      }),
    ),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('isian angka', () => {
  it('mengirim Number, dan kosong menjadi null', async () => {
    const { wrapper, model } = mountField(number('Tahun', 1990, 2100), 2024)
    const input = wrapper.find('input[type="number"]')
    expect(input.attributes('min')).toBe('1990')
    await input.setValue('2026')
    expect(model.value).toBe(2026)
    await input.setValue('')
    expect(model.value).toBeNull()
  })
})

describe('isian pilihan', () => {
  it('menampilkan semua opsi dan mengirim nilai opsi yang dipilih', async () => {
    const field = select('Warna', [
      { value: 'blue', label: 'Biru' },
      { value: 'sage', label: 'Hijau' },
    ])
    const { wrapper, model } = mountField(field, 'blue')
    expect(wrapper.findAll('option').map((o) => o.text())).toEqual(['Biru', 'Hijau'])
    await wrapper.find('select').setValue('sage')
    expect(model.value).toBe('sage')
  })
})

describe('isian gambar', () => {
  it('mengubah url dan alt tanpa menghapus pasangannya', async () => {
    const { wrapper, model } = mountField(image('Foto'), { url: '', alt: '' })
    const [url, alt] = wrapper.findAll('input')
    await url.setValue('/media/tim.jpg')
    await alt.setValue('Foto tim')
    expect(model.value).toEqual({ url: '/media/tim.jpg', alt: 'Foto tim' })
  })

  it('pratinjau hanya tampil untuk URL https atau jalur publik', async () => {
    const { wrapper } = mountField(image('Foto'), { url: 'javascript:alert(1)', alt: '' })
    expect(wrapper.find('.thumb img').exists()).toBe(false)
    await wrapper.setProps({ modelValue: { url: '//situs-lain.test/a.jpg', alt: '' } })
    expect(wrapper.find('.thumb img').exists()).toBe(false)
    await wrapper.setProps({ modelValue: { url: 'https://contoh.test/a.jpg', alt: '' } })
    expect(wrapper.find('.thumb img').attributes('src')).toBe('https://contoh.test/a.jpg')
  })
})

describe('isian menu (nav)', () => {
  const field = nav('Menu header', ['about', 'team', 'projects'])
  const value = [
    { route: 'about', label: 'Tentang', visible: true },
    { route: 'team', label: 'Tim', visible: true },
  ]

  it('mengubah label, menyembunyikan, dan mengurutkan item', async () => {
    const { wrapper, model } = mountField(field, value)
    await wrapper.find('input[aria-label="Label menu Tentang"]').setValue('Profil')
    expect(model.value[0]).toEqual({ route: 'about', label: 'Profil', visible: true })

    await wrapper.findAll('input[type="checkbox"]')[1].setValue(false)
    expect(model.value[1].visible).toBe(false)

    await wrapper.findAll('button[aria-label="Turunkan urutan"]')[0].trigger('click')
    expect(model.value.map((item) => item.route)).toEqual(['team', 'about'])
  })

  it('rute yang terhapus bisa ditambahkan lagi', async () => {
    const { wrapper, model } = mountField(field, value)
    const chip = wrapper.find('.missing .chip')
    expect(chip.text()).toContain('Karya')
    await chip.trigger('click')
    expect(model.value.at(-1)).toEqual({ route: 'projects', label: 'Karya', visible: true })
    expect(wrapper.find('.missing').exists()).toBe(false)
  })
})

describe('isian anggota', () => {
  it('memilih dan melepas anggota sampai batas maksimum', async () => {
    const { wrapper, model } = mountField(members('Pengampu', 2), ['fathin'])
    await flushPromises()
    const pick = (name) => wrapper.findAll('.pick').find((b) => b.text().includes(name))

    expect(pick('Fathin').attributes('aria-pressed')).toBe('true')
    await pick('Yudi').trigger('click')
    expect(model.value).toEqual(['fathin', 'yudi'])
    expect(pick('Adam').attributes('disabled')).toBeDefined()

    await pick('Fathin').trigger('click')
    expect(model.value).toEqual(['yudi'])
    expect(pick('Adam').attributes('disabled')).toBeUndefined()
  })

  it('slug yang anggotanya sudah tidak ada tetap tampil dan bisa dilepas', async () => {
    const { wrapper, model } = mountField(members('Pengampu', 6), ['hantu'])
    await flushPromises()
    const gone = wrapper.find('.pick.gone')
    expect(gone.text()).toContain('hantu (tidak ada)')
    await gone.trigger('click')
    expect(model.value).toEqual([])
  })
})

describe('isian daftar', () => {
  it('Tambah membuat item kosong sesuai jenis isiannya, lalu bisa diisi', async () => {
    const field = list('Langkah', 3, {
      title: text('Judul', 40),
      year: number('Tahun', 1990, 2100),
      tone: select('Warna', [{ value: 'blue', label: 'Biru' }]),
    })
    const { wrapper, model } = mountField(field, [])
    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Tambah langkah'))
      .trigger('click')
    expect(model.value).toEqual([{ title: '', year: null, tone: 'blue' }])

    await wrapper.find('[data-path="seksi.isian.0.title"] input').setValue('Mulai')
    expect(model.value[0].title).toBe('Mulai')
  })
})
