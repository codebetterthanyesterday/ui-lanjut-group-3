import { ref, watch } from 'vue'

const PREFIX = 'portofolio.'

function normalizeKey(key) {
  return key.startsWith(PREFIX) ? key : `${PREFIX}${key}`
}

function readStored(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && 'data' in parsed) {
      return parsed
    }
    return null
  } catch {
    return null
  }
}

/**
 * Menyimpan draf otomatis ke localStorage dengan watch deep (E4-07).
 * Semua kunci selalu berawalan "portofolio.".
 */
export function useDraft(key, source, { enabled = true } = {}) {
  const storageKey = normalizeKey(key)
  const existing = readStored(storageKey)

  const hasDraft = ref(Boolean(existing))
  const draftSavedAt = ref(existing?.savedAt ?? null)
  let suspended = false

  function suspend() {
    suspended = true
  }

  function resume() {
    suspended = false
  }

  function writeDraft(value) {
    if (!enabled || suspended) return
    try {
      const payload = {
        savedAt: new Date().toISOString(),
        data: value,
      }
      localStorage.setItem(storageKey, JSON.stringify(payload))
      draftSavedAt.value = payload.savedAt
    } catch {
      // Abaikan bila localStorage penuh atau diblokir.
    }
  }

  watch(
    source,
    (next) => {
      writeDraft(next)
    },
    { deep: true },
  )

  function restoreDraft(applyFn) {
    const stored = readStored(storageKey)
    if (!stored) {
      hasDraft.value = false
      return null
    }
    suspend()
    if (typeof applyFn === 'function') {
      applyFn(stored.data)
    }
    hasDraft.value = false
    resume()
    return stored.data
  }

  function clearDraft() {
    try {
      localStorage.removeItem(storageKey)
    } catch {
      // Abaikan bila localStorage diblokir.
    }
    hasDraft.value = false
    draftSavedAt.value = null
  }

  return {
    storageKey,
    hasDraft,
    draftSavedAt,
    restoreDraft,
    discardDraft: clearDraft,
    clearDraft,
    suspend,
    resume,
  }
}
