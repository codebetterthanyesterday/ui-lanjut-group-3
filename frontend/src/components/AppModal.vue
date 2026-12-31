<script>
// Modal yang sedang terbuka, yang teratas di akhir. Dibagi ke semua modal supaya Esc hanya
// menutup yang teratas dan kunci scroll baru dilepas setelah semuanya tertutup.
const stack = []
</script>

<script setup>
import { onUnmounted, ref, watch } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import BaseButton from '@/components/BaseButton.vue'
import { useDialogFocus } from '@/composables/useDialogFocus'

/**
 * Dialog modal. Di HP (≤600px) tampil sebagai panel dari bawah (bottom sheet).
 * Tab berputar di dalam dialog, dan fokus kembali ke tombol pembuka setelah ditutup.
 * Props : open (tampil/tidak), title (judul + label aksesibilitas),
 *         busy (proses di dialog berjalan: X, Esc, dan klik latar dikunci)
 * Emit  : close  -> dipicu tombol X, klik latar, atau tombol Esc
 * Slot  : head (ganti judul), default (isi), footer (tombol aksi; bawaan "Mengerti")
 */
const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, default: '' },
  busy: { type: Boolean, default: false },
  /** Lebih lebar, untuk isi seperti pemilih media dan editor gambar. */
  wide: { type: Boolean, default: false },
})
const emit = defineEmits(['close'])

const sheet = ref(null)
const { enter, leave, focusFirst, focusLast } = useDialogFocus(sheet)

const token = {}
let locked = false

function onKey(event) {
  if (event.key === 'Escape' && stack.at(-1) === token) close()
}

function close() {
  if (!props.busy) emit('close')
}

function setLocked(value) {
  if (value === locked) return
  locked = value
  if (value) stack.push(token)
  else stack.splice(stack.indexOf(token), 1)
  document.documentElement.style.overflow = stack.length ? 'hidden' : ''
  if (value) {
    window.addEventListener('keydown', onKey)
    enter()
  } else {
    window.removeEventListener('keydown', onKey)
    leave()
  }
}

watch(
  () => props.open,
  (value) => setLocked(Boolean(value)),
  { immediate: true },
)
onUnmounted(() => setLocked(false))
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="open" class="scrim" @click.self="close">
        <span class="sr-only" tabindex="0" data-focus-guard @focus="focusLast"></span>
        <div
          ref="sheet"
          class="sheet"
          :class="{ wide }"
          tabindex="-1"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
        >
          <div class="grab" aria-hidden="true"></div>
          <div class="sh">
            <slot name="head">
              <h3>{{ title }}</h3>
            </slot>
            <BaseButton
              class="iconbtn"
              aria-label="Tutup"
              :disabled="busy"
              disabled-reason="Tunggu sampai proses ini selesai."
              @click="close"
            >
              <AppIcon name="x" />
            </BaseButton>
          </div>

          <slot />

          <div class="sf">
            <slot name="footer">
              <AppButton @click="close">Mengerti</AppButton>
            </slot>
          </div>
        </div>
        <span class="sr-only" tabindex="0" data-focus-guard @focus="focusFirst"></span>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.scrim {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal);
  background: var(--color-scrim);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: 20px;
}

.sheet {
  width: min(540px, 100%);
  max-height: calc(100dvh - 40px);
  overflow: auto;
  background: var(--color-bg);
  color: var(--color-ink);
  border-radius: var(--radius-3xl);
  box-shadow: var(--shadow-sheet);
  display: grid;
}

.sheet.wide {
  width: min(960px, 100%);
  /* Kisi gambar tidak boleh melebarkan dialog. */
  grid-template-columns: minmax(0, 1fr);
}

.sheet:focus {
  outline: none;
}

.sh {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding: 24px 24px 0;
}

.sh :deep(h3) {
  font-size: var(--text-2xl);
  font-weight: var(--weight-black);
  letter-spacing: -0.04em;
  padding-top: 4px;
}

/* Paragraf isi standar: <p class="sb2"> di slot default */
.sheet :deep(.sb2) {
  padding: 12px 24px 4px;
  color: var(--color-muted);
  font-size: 16.5px;
}

.sf {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  padding: 20px 24px 24px;
  flex-wrap: wrap;
}

.grab {
  display: none;
}

.modal-enter-active,
.modal-leave-active {
  transition: opacity var(--duration-base);
}

.modal-enter-active .sheet,
.modal-leave-active .sheet {
  transition: transform 0.5s var(--ease-spring);
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-from .sheet,
.modal-leave-to .sheet {
  transform: translateY(30px) scale(0.94) rotate(-1deg);
}

@media (max-width: 600px) {
  .scrim {
    place-items: end stretch;
    padding: 0;
  }

  .sheet {
    width: 100%;
    border-radius: var(--radius-3xl) var(--radius-3xl) 0 0;
    max-height: 92dvh;
    padding-bottom: env(safe-area-inset-bottom, 0px);
  }

  .grab {
    display: block;
    width: 44px;
    height: 5px;
    border-radius: 9px;
    background: var(--color-line-strong);
    margin: 10px auto 0;
  }

  .sh {
    padding-top: 12px;
  }

  .modal-enter-active .sheet,
  .modal-leave-active .sheet {
    transition: transform var(--duration-slow) var(--ease-out);
  }

  .modal-enter-from .sheet,
  .modal-leave-to .sheet {
    transform: translateY(100%);
  }

  .sf :deep(.btn) {
    flex: 1;
  }
}
</style>
