import { describe, expect, it } from 'vitest'
import { PAGE_KEYS, PAGES, getDefaults, getPage } from '@/content'

// Kunci halaman harus sama persis dengan PageContent::KEYS di Laravel.
const BACKEND_KEYS = [
  'global',
  'home',
  'about',
  'team',
  'member-detail',
  'projects',
  'project-detail',
  'contact',
  'not-found',
]

const FIELD_TYPES = [
  'text',
  'textarea',
  'thin',
  'number',
  'email',
  'url',
  'image',
  'select',
  'tags',
  'members',
  'list',
  'nav',
]

/** Periksa satu nilai terhadap skema isiannya; kembalikan daftar masalah. */
function problems(field, value, path) {
  const out = []
  if (!FIELD_TYPES.includes(field.type)) out.push(`${path}: jenis "${field.type}" tidak dikenal`)
  if (!field.label) out.push(`${path}: tanpa label`)
  if (value === undefined) return [...out, `${path}: tidak punya nilai bawaan`]

  switch (field.type) {
    case 'text':
    case 'textarea':
    case 'thin':
    case 'email':
    case 'url':
      if (typeof value !== 'string') out.push(`${path}: harus teks`)
      else if (value.length > field.max)
        out.push(`${path}: ${value.length} > ${field.max} karakter`)
      break
    case 'number':
      // null = belum diisi, jadi teksnya tidak tampil.
      if (value === null) break
      if (value < field.min || value > field.max)
        out.push(`${path}: di luar ${field.min}-${field.max}`)
      break
    case 'select':
      if (!field.options.some((o) => o.value === value))
        out.push(`${path}: pilihan "${value}" tidak ada`)
      break
    case 'image':
      if (Object.keys(value).sort().join() !== 'alt,url') out.push(`${path}: harus {url, alt}`)
      break
    case 'tags':
    case 'members':
      if (!Array.isArray(value) || value.length > field.max)
        out.push(`${path}: daftar melebihi ${field.max}`)
      else if (field.itemMax && value.some((v) => v.length > field.itemMax))
        out.push(`${path}: item melebihi ${field.itemMax} karakter`)
      break
    case 'nav':
      if (value.map((item) => item.route).join() !== field.routes.join())
        out.push(`${path}: rute bawaan harus ${field.routes.join(', ')}`)
      break
    case 'list':
      if (!Array.isArray(value) || value.length > field.max)
        out.push(`${path}: daftar melebihi ${field.max}`)
      else
        value.forEach((item, i) => {
          out.push(...objectProblems(field.fields, item, `${path}.${i}`))
        })
      break
  }
  return out
}

function objectProblems(fields, values, path) {
  const out = Object.entries(fields).flatMap(([name, field]) =>
    problems(field, values?.[name], `${path}.${name}`),
  )
  for (const name of Object.keys(values ?? {})) {
    if (!fields[name]) out.push(`${path}.${name}: nilai bawaan tanpa skema`)
  }
  return out
}

describe('skema konten halaman', () => {
  it('mencakup semua halaman yang dikenal API', () => {
    expect(PAGE_KEYS).toEqual(BACKEND_KEYS)
  })

  it.each(PAGES.map((page) => [page.key, page]))('%s: bawaan cocok dengan skema', (key, page) => {
    const { layout, ...defaults } = page.defaults
    const found = Object.entries(page.sections).flatMap(([name, section]) => [
      ...(section.label ? [] : [`${key}.${name}: seksi tanpa label`]),
      ...objectProblems(section.fields, defaults[name], `${key}.${name}`),
    ])
    for (const name of Object.keys(defaults)) {
      if (!page.sections[name]) found.push(`${key}.${name}: seksi tanpa skema`)
    }

    expect(page.label).toBeTruthy()
    expect(found).toEqual([])
    // Hanya Beranda dan Tentang yang seksinya bisa diurutkan; urutan bawaan = urutan tampil.
    expect(layout?.order).toEqual(page.layout)
    expect(Object.keys(page.sections)).toEqual(expect.arrayContaining(page.layout ?? []))
  })

  it('setiap halaman punya SEO', () => {
    for (const page of PAGES) expect(page.sections.seo?.fields.title.max).toBe(120)
  })

  it('bawaan tidak bisa diubah tanpa sengaja', () => {
    expect(() => {
      getDefaults('home').hero.lede = 'x'
    }).toThrow(TypeError)
    expect(Object.isFrozen(getDefaults('about').values.items[0])).toBe(true)
  })

  it('kunci tidak dikenal memberi galat yang jelas', () => {
    expect(() => getPage('blog')).toThrow('tidak dikenal')
  })
})
