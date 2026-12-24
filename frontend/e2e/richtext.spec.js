// Richtext di CMS (E14-06): dari mengetik di editor sampai tampil di situs.
// HTML tiruan API diambil dari contoh yang juga diuji konverter PHP (RichTextTest),
// jadi yang diperiksa di sini sama dengan yang dikirim backend.
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { mockApi, seedSession, VALID_TOKEN } from './support/mock-api.js'
import { MEMBERS, mockMembers } from './support/mock-members.js'
import { mockPages } from './support/mock-pages.js'
import { mockProjects, PROJECTS } from './support/mock-projects.js'
import { openSection } from './support/panel.js'

const CASES = JSON.parse(
  readFileSync(new URL('../../backend/tests/Fixtures/rich-text.json', import.meta.url)),
)
const contoh = (nama) => CASES.find((item) => item.nama === nama)
const CERITA = contoh('cerita proyek')
const BARIS_BARU = contoh('teks lama berbaris')
const TENTANG = contoh('tentang anggota')
const htmlOf = (markdown) => CASES.find((item) => item.markdown === markdown)?.html ?? null

// Bagian editor langsung terbuka tanpa animasi, jadi posisi yang diklik tidak bergeser.
test.use({ contextOptions: { reducedMotion: 'reduce' } })

const editor = (scope, name) => scope.getByRole('textbox', { name })
const toolButton = (scope, name) => scope.getByRole('button', { name, exact: true })
const unsaved = (page) => page.getByText(/^[\s·]*Belum disimpan$/)

/** Klik lalu tunggu kursor benar-benar ada di elemen itu sebelum mengetik. */
async function caretIn(target) {
  await target.click()
  await expect
    .poll(() => target.evaluate((el) => el.contains(window.getSelection().anchorNode)))
    .toBe(true)
}

/** Pilih satu kata di editor dengan klik ganda, seperti pengguna. */
async function selectWord(area, word) {
  const box = await area.evaluate((root, text) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const start = walker.currentNode.data.indexOf(text)
      if (start < 0) continue
      const range = document.createRange()
      range.setStart(walker.currentNode, start)
      range.setEnd(walker.currentNode, start + text.length)
      root.scrollIntoView({ block: 'center', behavior: 'instant' })
      const { x, y, width, height } = range.getBoundingClientRect()
      return { x: x + width / 2, y: y + height / 2 }
    }
  }, word)
  await area.page().mouse.dblclick(box.x, box.y)
  await expect.poll(() => area.evaluate(() => window.getSelection().toString().trim())).toBe(word)
}

async function asAdmin(page) {
  await mockApi(page)
  await seedSession(page, VALID_TOKEN)
}

/** Panel anggota: satu proyek milik ketua dan profil dengan simpan otomatis. */
async function mockPortal(page, { profile } = {}) {
  const state = { project: null, saved: [] }
  await seedSession(page, VALID_TOKEN)
  await page.route('**/api/**', (route) => {
    const request = route.request()
    const method = request.method()
    const path = new URL(request.url()).pathname.replace(/^\/api/, '')
    const reply = (data, status = 200) => route.fulfill({ status, json: { data } })

    if (path === '/auth/me') return reply({ id: 9, name: 'Dina', role: 'member', member_id: 5 })
    if (path === '/member/categories') return reply([{ id: 1, name: 'Web App' }])
    if (path === '/member/profile' && method === 'PUT') {
      state.saved.push(request.postDataJSON().profile)
      return route.fulfill({ json: { draft_version: state.saved.length } })
    }
    if (path === '/member/profile') return reply(profile)
    if (path === '/member/team-projects/7/submission') {
      state.project.review = { kind: 'publish', status: 'pending', note: null }
      return reply(state.project)
    }
    if (path.startsWith('/member/team-projects') && ['POST', 'PUT'].includes(method)) {
      const { contribution, ...content } = request.postDataJSON()
      const lead = { id: 5, slug: 'dina', name: 'Dina', role: 'QA', tone: 'sage' }
      state.project = {
        ...content,
        id: 7,
        slug: 'pantau-kebun',
        status: 'draft',
        published: false,
        category: 'Web App',
        cover: null,
        version: 1,
        draft_version: 0,
        is_lead: true,
        my_status: 'accepted',
        lead,
        review: null,
        members: [{ ...lead, status: 'accepted', contribution }],
        body_html: htmlOf(content.body),
      }
      return reply(state.project, method === 'POST' ? 201 : 200)
    }
    if (path === '/member/team-projects/7') return reply(state.project)
    if (path.startsWith('/pages/')) return reply({ content: {} })
    return reply([])
  })
  return state
}

const PROFILE = {
  ...MEMBERS[0],
  id: 5,
  slug: 'dina',
  name: 'Dina',
  photo: null,
  photo_media_id: null,
  about: '* gaya lama\n* tetap utuh',
  version: 1,
  draft_version: 0,
  has_draft: false,
  experiences: [
    { id: 1, period: '2026', title: 'Penguji', org: 'Gatra', description: 'Menguji __rilis__.' },
    { id: 2, period: '2025', title: 'Asisten', org: 'Lab RPL', description: 'Mendampingi kelas.' },
  ],
}

test('ketua menulis cerita dari kerangka: ditahan saat masih kosong, lalu tampil berformat', async ({
  page,
}) => {
  const state = await mockPortal(page)
  await page.goto('/member/projects/new')
  await page.getByLabel('Judul proyek').fill('Pantau Kebun')
  await page.getByLabel('Ringkasan singkat').fill('Catatan panen')
  await page.getByLabel('Kategori').selectOption('1')
  await openSection(page, 'Tim')
  await page.getByLabel('Kontribusi saya').fill('QA')
  await openSection(page, 'Cerita')

  const story = editor(page, 'Cerita proyek')
  await page.getByRole('button', { name: 'Pakai kerangka' }).click()
  await expect(story.locator('h2')).toHaveText(['Latar belakang', 'Tantangan', 'Solusi', 'Hasil'])
  await page.getByRole('button', { name: 'Ajukan', exact: true }).click()
  await expect(page.getByText('Lengkapi dulu: Cerita proyek')).toBeVisible()
  expect(state.project).toBeNull()

  const under = (heading) => story.locator(`h2:has-text("${heading}") + p`)
  // Kerangka bisa diurungkan; setelah dipakai, ketikan langsung masuk ke bawah judul pertama.
  await toolButton(page, 'Urungkan').click()
  await page.getByRole('button', { name: 'Pakai kerangka' }).click()
  await page.keyboard.type('Warga mencatat panen di ')
  await toolButton(page, 'Tebal').click()
  await page.keyboard.type('buku tulis')
  await toolButton(page, 'Tebal').click()
  await page.keyboard.type('.')
  await caretIn(under('Tantangan'))
  await toolButton(page, 'Daftar').click()
  await page.keyboard.type('Sinyal lemah')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Buku mudah hilang')
  await caretIn(under('Solusi'))
  await page.keyboard.type('Catatan tersimpan di HP.')
  await caretIn(under('Hasil'))
  await page.keyboard.type('Panen tercatat tiap minggu.')

  await page.getByRole('button', { name: 'Pratinjau' }).click()
  await expect(page).toHaveURL('/member/projects/7')
  expect(state.project.body).toBe(CERITA.markdown)
  const preview = page.frameLocator('iframe[title="Pratinjau proyek"]').locator('.story')
  await expect(preview.locator('h2')).toHaveCount(4)
  await expect(preview.locator('strong')).toHaveText('buku tulis')

  await page.getByRole('button', { name: 'Ajukan', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Ajukan' }).click()
  await expect(page.getByText('Sedang ditinjau admin.')).toBeVisible()
})

test('admin meninjau cerita berformat, dan diberi tahu bila hanya Markdown-nya yang berbeda', async ({
  page,
}) => {
  await asAdmin(page)
  await mockProjects(page)
  const review = (id, title, before, after) => ({
    id,
    kind: 'publish',
    conflict: false,
    lead: { name: 'Dina' },
    project: { id, title, status: 'published', version: 2, draft_version: 1 },
    before: { body: before.markdown, body_html: before.html },
    content: { body: after.markdown, body_html: after.html },
    images: {},
    categories: {},
  })
  const starred = { markdown: '* Vue\n* Laravel', html: contoh('daftar pendek').html }
  await page.route('**/api/admin/project-reviews', (route) =>
    route.fulfill({
      json: {
        data: [
          review(1, 'Pantau Kebun', BARIS_BARU, CERITA),
          review(2, 'Gatra Dasbor', starred, contoh('daftar pendek')),
        ],
      },
    }),
  )
  await page.goto('/admin/projects')
  const queue = page.getByRole('region', { name: 'Menunggu tinjauan' })
  const dialog = page.getByRole('dialog')
  const sameNote = dialog.getByText('Tampilannya sama, hanya penulisan Markdown-nya yang berbeda.')

  await queue.getByRole('button', { name: /Pantau Kebun/ }).click()
  await expect(dialog.locator('.before')).toContainText('Sekarang')
  await expect(dialog.locator('.before br')).toHaveCount(1)
  await expect(dialog.locator('.after h2')).toHaveCount(4)
  await expect(dialog.locator('.after li')).toHaveText(['Sinyal lemah', 'Buku mudah hilang'])
  await expect(dialog.locator('.after')).not.toContainText('**')
  await expect(sameNote).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)

  await queue.getByRole('button', { name: /Gatra Dasbor/ }).click()
  await expect(sameNote).toBeVisible()
  await expect(dialog.locator('.before')).toContainText('* Vue')
  await expect(dialog.locator('.after')).toContainText('- Vue')
})

test('halaman publik menampilkan format dan mempertahankan baris baru', async ({ page }) => {
  await mockApi(page)
  await mockPages(page)
  await mockMembers(page, [
    {
      ...MEMBERS[0],
      about: TENTANG.markdown,
      about_html: TENTANG.html,
      experiences: [
        {
          ...MEMBERS[0].experiences[1],
          description: BARIS_BARU.markdown,
          description_html: BARIS_BARU.html,
        },
      ],
    },
  ])
  await mockProjects(page, [
    { ...PROJECTS[0], body: CERITA.markdown, body_html: CERITA.html },
    { ...PROJECTS[1], body: BARIS_BARU.markdown, body_html: BARIS_BARU.html },
  ])

  await page.goto('/projects/gatra-dasbor')
  const story = page.locator('.story')
  await expect(story.getByRole('heading', { level: 2 })).toHaveCount(4)
  await expect(story.getByRole('listitem')).toHaveCount(2)
  await expect(story).not.toContainText('##')

  await page.goto('/projects/kopi-kita')
  await expect(story.locator('p')).toHaveCount(2)
  expect(await story.locator('p').first().innerText()).toBe('Baris satu\nbaris dua')

  await page.goto('/team/fathin')
  await expect(page.locator('.about strong')).toHaveText('fondasi aplikasi')
  await expect(page.locator('.about li')).toHaveText(['Router', 'Sistem desain'])
  await page.goto('/team/fathin?tab=experiences')
  await expect(page.locator('.exp-text br')).toHaveCount(1)
})

test('anggota memformat Tentang dan pengalaman, isinya ikut pindah saat baris digeser', async ({
  page,
}) => {
  const { saved } = await mockPortal(page, { profile: PROFILE })
  await page.goto('/member/profile')
  await openSection(page, 'Cerita')
  const about = editor(page, 'Tentang')
  await about.fill('')
  await caretIn(about)
  await page.keyboard.type('Saya menjaga fondasi:')
  await page.keyboard.press('Enter')
  const tools = page.getByRole('toolbar').first()
  await toolButton(tools, 'Daftar').click()
  await page.keyboard.type('Router')

  await openSection(page, 'Pengalaman')
  const row = (title) => page.locator('.rep-row', { hasText: title })
  const openRow = async (title) => {
    const toggle = row(title).locator('.rep-toggle')
    if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click()
  }
  await openRow('Asisten')
  await selectWord(editor(row('Asisten'), 'Deskripsi'), 'kelas')
  await toolButton(row('Asisten'), 'Miring').click()
  await expect(editor(row('Asisten'), 'Deskripsi').locator('em')).toHaveText('kelas')
  await toolButton(row('Asisten'), 'Naikkan urutan').click()
  await expect(page.locator('.rep-row').first()).toContainText('Asisten')
  await expect(editor(row('Asisten'), 'Deskripsi')).toHaveText('Mendampingi kelas.')

  await expect
    .poll(() => saved.at(-1)?.experiences.map((item) => item.title))
    .toEqual(['Asisten', 'Penguji'])
  expect(saved.at(-1).about).toBe('Saya menjaga fondasi:\n\n- Router')
  // Pengalaman yang tidak disentuh tetap persis seperti semula.
  expect(saved.at(-1).experiences.map((item) => item.description)).toEqual([
    'Mendampingi *kelas*.',
    'Menguji __rilis__.',
  ])
})

test('admin menipiskan kata di manifesto dan melihatnya di pratinjau', async ({
  page,
  isMobile,
}) => {
  await asAdmin(page)
  await mockMembers(page)
  await mockProjects(page)
  const store = await mockPages(page, {
    initial: { about: { intro: { manifesto: 'Kode yang _rapi_ dan jelas.' } } },
  })
  await page.goto('/admin/pages/about')
  const manifesto = editor(page, 'Manifesto')
  await expect(manifesto.locator('.thin')).toHaveText('rapi')
  await selectWord(manifesto, 'jelas')
  const thin = page.getByRole('button', { name: 'Huruf tipis' })
  await thin.click()
  await expect(thin).toHaveAttribute('aria-pressed', 'true')
  await expect(manifesto.locator('.thin')).toHaveText(['rapi', 'jelas'])

  if (isMobile) await page.getByRole('button', { name: 'Pratinjau' }).click()
  const site = page.frameLocator('.preview-pane iframe').locator('.manifesto')
  await expect(site.locator('.thin')).toHaveText(['rapi', 'jelas'])
  await expect(site).toHaveText('Kode yang rapi dan jelas.')
  await site.click()
  await expect(manifesto).toBeFocused()

  await page.getByRole('button', { name: 'Simpan draf' }).click()
  await expect(page.getByText('Draf disimpan.').first()).toBeVisible()
  expect(store.about.draft.intro.manifesto).toBe('Kode yang _rapi_ dan _jelas_.')
})

test('membuka editor tanpa mengubah apa pun tidak menyimpan', async ({ page }) => {
  await page.clock.install()
  await asAdmin(page)
  await mockPages(page)
  await mockMembers(page)
  await mockProjects(page, [{ ...PROJECTS[0], body: '* gaya lama\n* __utuh__' }])
  const writes = []
  page.on('request', (request) => {
    if (['POST', 'PUT', 'PATCH'].includes(request.method())) writes.push(request.url())
  })

  await page.goto('/admin/projects/1')
  await openSection(page, 'Cerita')
  await editor(page, 'Cerita proyek').click()
  await page.clock.runFor(3000)
  await expect(unsaved(page)).toHaveCount(0)
  const drafts = await page.evaluate(() =>
    Object.keys(localStorage).filter((key) => key.includes('draft')),
  )
  expect(drafts).toEqual([])

  await page.goto('/admin/pages/about')
  await caretIn(editor(page, 'Manifesto'))
  await page.clock.runFor(3000)
  await expect(unsaved(page)).toHaveCount(0)
  expect(writes).toEqual([])

  // Pembanding: satu huruf saja sudah memunculkan status itu.
  await page.keyboard.type('a')
  await expect(unsaved(page)).toBeVisible()
})

test('membuka profil di portal tanpa mengubah apa pun tidak membuat draf', async ({ page }) => {
  await page.clock.install()
  const { saved } = await mockPortal(page, { profile: PROFILE })
  await page.goto('/member/profile')
  await openSection(page, 'Cerita')
  await editor(page, 'Tentang').click()
  await openSection(page, 'Pengalaman')
  await page.locator('.rep-row .rep-toggle').first().click()
  await caretIn(editor(page.locator('.rep-row').first(), 'Deskripsi'))
  await page.clock.runFor(5000)
  expect(saved).toEqual([])

  // Pembanding: satu huruf saja sudah disimpan otomatis.
  await page.keyboard.type('a')
  await page.clock.runFor(5000)
  await expect.poll(() => saved.length).toBeGreaterThan(0)
})

test('toolbar dipakai lewat keyboard: format dan tautan', async ({ page }) => {
  await asAdmin(page)
  await mockProjects(page, [{ ...PROJECTS[0], body: 'Lihat dokumentasi' }])
  await page.goto('/admin/projects/1')
  await openSection(page, 'Cerita')
  const story = editor(page, 'Cerita proyek')
  const tools = page.getByRole('toolbar')
  await selectWord(story, 'dokumentasi')

  // Satu perhentian Tab untuk seluruh toolbar; panah berpindah antartombol.
  await page.keyboard.press('Shift+Tab')
  await expect(toolButton(tools, 'Judul')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(toolButton(tools, 'Tebal')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(story).toBeFocused()
  await expect(story.locator('strong')).toHaveText('dokumentasi')
  // Tiptap memfokuskan ulang area tulis di frame berikutnya; tunggu sebelum menekan tombol lagi.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))))

  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(toolButton(tools, 'Tautan')).toBeFocused()
  await page.keyboard.press('Enter')
  const address = page.getByLabel('Alamat tautan')
  await expect(address).toBeFocused()
  await page.keyboard.type('javascript:alert(1)')
  await page.keyboard.press('Enter')
  await expect(address).toHaveAttribute('aria-invalid', 'true')
  await address.fill('https://contoh.com')
  await page.keyboard.press('Enter')
  await expect(story.locator('a')).toHaveAttribute('href', 'https://contoh.com')
  await expect(unsaved(page)).toBeVisible()
})
