import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import {
  MESSAGES_STORAGE_KEY,
  resetMessagesState,
  useMessages,
  validateContactForm,
} from '../useMessages'
import { setAuthToken } from '../useApi'

const json = (status, body) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: status === 204 ? {} : { 'Content-Type': 'application/json' },
  })

beforeEach(() => {
  localStorage.clear()
  resetMessagesState()
  setAuthToken('token-admin')
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  setAuthToken(null)
  vi.unstubAllGlobals()
})

describe('validateContactForm', () => {
  it('menghasilkan pesan error per kolom saat kosong atau tidak valid', () => {
    const errors = validateContactForm({
      name: 'Ab',
      email: 'salah',
      phone: '1234',
      need: '',
      body: 'Terlalu singkat',
    })

    expect(errors.name).toBe('Minimal 3 huruf')
    expect(errors.email).toBe('Contoh: nama@domain.com')
    expect(errors.phone).toBe('Format 08xx atau +628xx')
    expect(errors.need).toBe('Pilih salah satu')
    expect(errors.body).toContain('Minimal 20 karakter')
  })

  it('lolos bila seluruh kolom valid termasuk nomor +628xx', () => {
    const errors = validateContactForm({
      name: 'Laras Wijaya',
      email: 'laras@kopinusa.id',
      phone: '+62 812-3456-7890',
      need: 'Website',
      body: 'Kami ingin membuat website katalog untuk tiga cabang kedai kopi.',
    })

    expect(errors).toEqual({})
  })

  it('menerapkan batas panjang pesan 20–500 karakter', () => {
    const form = {
      name: 'Laras Wijaya',
      email: 'laras@example.com',
      phone: '081234567890',
      need: 'Website',
      body: 'a'.repeat(19),
    }

    expect(validateContactForm(form).body).toContain('kurang 1 lagi')
    expect(validateContactForm({ ...form, body: 'a'.repeat(20) })).toEqual({})
    expect(validateContactForm({ ...form, body: 'a'.repeat(500) })).toEqual({})
    expect(validateContactForm({ ...form, body: 'a'.repeat(501) }).body).toBe('Maksimal 500 karakter')
  })
})

describe('useMessages', () => {
  it('sendMessage menyimpan nomor referensi di localStorage dan memperbarui daftar tiket', async () => {
    const created = {
      id: 1,
      reference: 'MSG-26-0001',
      to_member_id: null,
      to_member: null,
      name: 'Laras Wijaya',
      need: 'Website',
      status: 'sent',
      body: 'Kami butuh website katalog produk untuk kedai kopi.',
    }
    fetch.mockResolvedValueOnce(json(201, { data: created }))

    const { sendMessage, myRefs, myMessages, lastSentMessage } = useMessages()
    const res = await sendMessage({ name: 'Laras Wijaya' })

    expect(res.reference).toBe('MSG-26-0001')
    expect(lastSentMessage.value.reference).toBe('MSG-26-0001')
    expect(myRefs.value).toEqual(['MSG-26-0001'])
    expect(JSON.parse(localStorage.getItem(MESSAGES_STORAGE_KEY))).toEqual(['MSG-26-0001'])
    expect(myMessages.value).toHaveLength(1)
  })

  it('menormalkan nomor referensi dari respons sebelum menyimpan dan tidak menggandakan tiket', async () => {
    const created = { id: 2, reference: ' msg-26-0042 ', status: 'sent' }
    fetch.mockResolvedValue(json(201, { data: created }))

    const store = useMessages()
    await store.sendMessage({ name: 'Laras Wijaya' })
    await store.sendMessage({ name: 'Laras Wijaya' })

    expect(store.myRefs.value).toEqual(['MSG-26-0042'])
    expect(JSON.parse(localStorage.getItem(MESSAGES_STORAGE_KEY))).toEqual(['MSG-26-0042'])
    expect(store.myMessages.value).toHaveLength(1)
  })

  it('fetchMyMessages memuat tiket dari referensi tersimpan dan membuang yang 404', async () => {
    localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(['MSG-26-0001', 'MSG-26-9999']))
    resetMessagesState()
    // Muat ulang dari localStorage lewat composable baru setelah set manual
    const store = useMessages()
    store.myRefs.value = ['MSG-26-0001', 'MSG-26-9999']

    fetch.mockImplementation((url) => {
      if (String(url).includes('MSG-26-0001')) {
        return Promise.resolve(
          json(200, {
            data: { id: 1, reference: 'MSG-26-0001', status: 'replied', reply: 'Siap!' },
          }),
        )
      }
      return Promise.resolve(json(404, { message: 'Tidak ditemukan' }))
    })

    const list = await store.fetchMyMessages()

    expect(list).toHaveLength(1)
    expect(list[0].reference).toBe('MSG-26-0001')
    expect(store.myRefs.value).toEqual(['MSG-26-0001'])
    expect(store.repliedCount.value).toBe(1)
  })

  it('fetchAdminMessages, markAsRead, replyMessage, dan deleteMessage menyinkronkan unreadCount singleton', async () => {
    const msg1 = { id: 10, reference: 'MSG-26-0010', name: 'A', status: 'sent', body: 'Pesan A' }
    const msg2 = { id: 11, reference: 'MSG-26-0011', name: 'B', status: 'sent', body: 'Pesan B' }

    fetch
      .mockResolvedValueOnce(
        json(200, {
          data: [msg1, msg2],
          counts: { all: 2, sent: 2, read: 0, replied: 0 },
        }),
      )
      .mockResolvedValueOnce(json(200, { data: { ...msg1, status: 'read' } }))
      .mockResolvedValueOnce(json(200, { data: { ...msg2, status: 'replied', reply: 'Halo B!' } }))
      .mockResolvedValueOnce(json(204, null))

    const admin = useMessages()
    const sidebarObserver = useMessages()

    await admin.fetchAdminMessages()
    expect(sidebarObserver.unreadCount.value).toBe(2)

    await admin.markAsRead(10)
    expect(sidebarObserver.unreadCount.value).toBe(1)
    expect(admin.statusCounts.value.read).toBe(1)

    await admin.replyMessage(11, 'Halo B!')
    expect(sidebarObserver.unreadCount.value).toBe(0)
    expect(admin.statusCounts.value.replied).toBe(1)

    const deleted = await admin.deleteMessage(10)
    expect(deleted).toBe(true)
    expect(admin.messages.value).toHaveLength(1)
  })
})
