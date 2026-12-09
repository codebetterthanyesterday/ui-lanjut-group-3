import { describe, it, expect, beforeEach } from 'vitest'
import { nextTick, reactive } from 'vue'
import { useDraft } from '../useDraft'

beforeEach(() => {
  localStorage.clear()
})

describe('useDraft', () => {
  it('menyimpan perubahan secara otomatis ke localStorage dengan awalan portofolio.', async () => {
    const form = reactive({ title: '', summary: '' })
    const { storageKey, hasDraft } = useDraft('project.draft.new', form)

    expect(storageKey).toBe('portofolio.project.draft.new')
    expect(hasDraft.value).toBe(false)

    form.title = 'Judul Draf'
    await nextTick()

    const saved = JSON.parse(localStorage.getItem(storageKey))
    expect(saved.data.title).toBe('Judul Draf')
    expect(saved.savedAt).toBeTruthy()
  })

  it('mendeteksi draf tersimpan, memulihkan, dan membuang draf', () => {
    localStorage.setItem(
      'portofolio.project.draft.12',
      JSON.stringify({
        savedAt: '2026-12-09T10:00:00.000Z',
        data: { title: 'Draf Lama', summary: 'Ringkasan lama' },
      }),
    )

    const form = reactive({ title: '', summary: '' })
    const { hasDraft, restoreDraft, discardDraft } = useDraft('project.draft.12', form)

    expect(hasDraft.value).toBe(true)

    restoreDraft((data) => {
      Object.assign(form, data)
    })

    expect(form.title).toBe('Draf Lama')
    expect(hasDraft.value).toBe(false)

    discardDraft()
    expect(localStorage.getItem('portofolio.project.draft.12')).toBeNull()
  })
})
