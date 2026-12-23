import { ref } from 'vue'
import { apiFetch, apiUpload } from '@/composables/useApi'
import { uploadMessage } from '@/utils/mediaFiles'

/**
 * Alur editor gambar yang sama untuk semua isian dan halaman Media:
 * buka, lalu unggah hasilnya sebagai salinan atau pengganti.
 */
export function useImageEdit(endpoint, onSaved) {
  const editing = ref(null)
  const busy = ref(false)
  const error = ref('')

  /** `media` boleh hanya punya url (konten halaman tidak menyimpan id): dicari di pustaka. */
  async function open({ id, url, alt_text }) {
    error.value = ''
    let media
    if (id) media = (await apiFetch(`${endpoint}/${id}`)).data
    else {
      const search = url.split('/').pop()
      const { data } = await apiFetch(endpoint, { query: { search } })
      media = data.find((item) => item.url === url)
      if (!media) throw new Error('Hanya gambar yang ada di Media yang bisa diedit.')
    }
    editing.value = { ...media, alt_text: alt_text || media.alt_text }
  }

  async function save({ file, replace }) {
    const media = editing.value
    if (!media || busy.value) return
    busy.value = true
    error.value = ''
    const body = new FormData()
    body.append('file', file)
    if (!replace) body.append('alt_text', media.alt_text ?? '')
    try {
      const path = replace ? `${endpoint}/${media.id}/replace` : endpoint
      const { data } = await apiUpload(path, body)
      editing.value = null
      onSaved(data, { replace })
    } catch (err) {
      error.value = uploadMessage(err)
    } finally {
      busy.value = false
    }
  }

  function close() {
    editing.value = null
  }

  return { editing, busy, error, open, save, close }
}
