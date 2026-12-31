<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import AppButton from '@/components/AppButton.vue'
import UiState from '@/components/UiState.vue'
import PageBreadcrumb from '@/components/public/PageBreadcrumb.vue'
import { useMessages } from '@/composables/useMessages'
import { usePageContent } from '@/composables/usePageContent'
import { useToast } from '@/composables/useToast'

const { content: global } = usePageContent('global')
// Teks Pesan saya dari CMS: konten Kontak, seksi Pesan saya (E9-10).
const { content: contactPage } = usePageContent('contact')
const words = computed(() => contactPage.value.messages)
const { toast } = useToast()
const {
  myMessages,
  loadingMine,
  mineLoaded,
  mineError,
  loadingTicket,
  ticketError,
  fetchMyMessages,
  lookupAndRemember,
} = useMessages()

const lookupRef = ref('')
const lookupInput = ref(null)
const lookupError = ref('')
watch(lookupRef, () => (lookupError.value = ''))

const STATUS_META = {
  sent: { label: 'TERKIRIM', tone: 'var(--color-accent-blue)' },
  read: { label: 'DIBACA', tone: 'var(--color-accent-lime)' },
  replied: { label: 'DIBALAS', tone: 'var(--color-accent-sage)' },
}

const isInitialLoading = computed(() => loadingMine.value && !mineLoaded.value)

function recipientLabel(message) {
  if (message.to_member) {
    return message.to_member.deleted
      ? `${message.to_member.name} (dihapus)`
      : message.to_member.name
  }
  return message.to_member_id ? 'Anggota (dihapus)' : global.value.identity.name
}

function formatDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

async function handleLookup() {
  const code = lookupRef.value.trim().toUpperCase()
  if (loadingTicket.value) return
  if (!code) {
    lookupError.value = 'Tulis dulu nomor referensinya, contoh MSG-26-K7P2QX.'
    lookupInput.value?.focus()
    return
  }
  const found = await lookupAndRemember(code)
  if (!found) {
    toast(ticketError.value?.message || `Referensi ${code} tidak ditemukan.`, { bad: true })
    return
  }
  lookupRef.value = ''
  toast(`Tiket ${found.reference} ditambahkan`)
}

onMounted(fetchMyMessages)
</script>

<template>
  <section class="page wrap">
    <PageBreadcrumb />

    <h1 class="ptitle">
      {{ words.title }}<br v-if="words.title_thin" />
      <span v-if="words.title_thin" class="thin">{{ words.title_thin }}</span>
    </h1>

    <div class="psub">
      <p v-if="words.lede">{{ words.lede }}</p>
      <div class="psub-acts">
        <form class="lookup" @submit.prevent="handleLookup">
          <label class="sr-only" for="lookup-ref">Cari nomor referensi</label>
          <input
            id="lookup-ref"
            ref="lookupInput"
            v-model="lookupRef"
            :readonly="loadingTicket"
            :aria-invalid="Boolean(lookupError)"
            :aria-describedby="lookupError ? 'lookup-error' : undefined"
            type="text"
            placeholder="Cek ref: MSG-26-K7P2QX"
          />
          <AppButton type="submit" variant="soft" size="sm" :loading="loadingTicket">
            Lacak
          </AppButton>
        </form>
        <p v-if="lookupError" id="lookup-error" class="lookup-error" role="alert">
          {{ lookupError }}
        </p>
        <AppButton v-if="myMessages.length" :to="{ name: 'contact' }" variant="accent" icon="plus">
          {{ words.new_button }}
        </AppButton>
      </div>
    </div>

    <UiState
      :loading="isInitialLoading"
      :error="mineError"
      :empty="myMessages.length === 0"
      :rows="3"
      error-title="Gagal memuat pesan"
      empty-icon="inbox"
      :empty-title="words.empty_title"
      :empty-text="words.empty_text"
      @retry="fetchMyMessages"
    >
      <template #empty-actions>
        <AppButton :to="{ name: 'contact' }" icon="send">{{ words.empty_button }}</AppButton>
        <AppButton :to="{ name: 'team' }" variant="ghost">Lihat tim</AppButton>
      </template>

      <TransitionGroup name="list" tag="div" class="tickets">
        <article
          v-for="m in myMessages"
          :key="m.reference"
          class="ticket"
          :style="{ '--tone': (STATUS_META[m.status] ?? STATUS_META.sent).tone }"
        >
          <div class="main">
            <div class="meta-top">
              <small class="muted">Untuk · {{ m.need }}</small>
            </div>
            <h2 class="to">{{ recipientLabel(m) }}</h2>

            <div class="prog" aria-label="Progres pesan">
              <span class="on">Terkirim</span>
              <span :class="{ on: m.status !== 'sent' }">Dibaca</span>
              <span :class="{ on: m.status === 'replied' }">Dibalas</span>
            </div>

            <p class="body">{{ m.body }}</p>

            <div v-if="m.reply" class="reply">
              <small>Balasan dari {{ recipientLabel(m) }}</small>
              <p>{{ m.reply }}</p>
            </div>
          </div>

          <div class="stub">
            <div>
              <small>Referensi</small>
              <b>{{ m.reference }}</b>
            </div>
            <div>
              <small>{{ formatDate(m.created_at) }}</small>
            </div>
            <span class="stamp">{{ (STATUS_META[m.status] ?? STATUS_META.sent).label }}</span>
          </div>
        </article>
      </TransitionGroup>
    </UiState>
  </section>
</template>

<style scoped>
.psub {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-4);
  align-items: flex-end;
  margin-top: var(--space-6);
  padding-bottom: var(--space-5);
  border-bottom: 1.5px solid var(--color-ink);
}

.psub p {
  font-size: 19px;
  max-width: 44ch;
  line-height: 1.45;
}

.psub-acts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  align-items: center;
}

.lookup {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 4px 4px 14px;
  border: 1.5px solid var(--color-line-strong);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
}

.lookup input {
  width: 170px;
  border: 0;
  background: transparent;
  outline: none;
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

.psub .lookup-error {
  order: 1;
  flex-basis: 100%;
  max-width: none;
  color: var(--color-danger);
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
}

.tickets {
  display: grid;
  gap: 18px;
  margin-top: 36px;
}

.ticket {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 210px;
  border-radius: 24px;
  background: var(--color-surface);
  position: relative;
  filter: drop-shadow(0 10px 20px rgb(0 0 0 / 0.06));
  -webkit-mask:
    radial-gradient(circle 14px at calc(100% - 210px) 0, #0000 98%, #000) top / 100% 51%
      no-repeat,
    radial-gradient(circle 14px at calc(100% - 210px) 100%, #0000 98%, #000) bottom / 100% 51%
      no-repeat;
}

.ticket .main {
  padding: 24px 26px;
  display: grid;
  gap: 12px;
}

.meta-top small {
  font-weight: 700;
}

.ticket .to {
  font-size: clamp(24px, 2.6vw, 34px);
  font-weight: var(--weight-bold);
  letter-spacing: -0.035em;
}

.ticket .body {
  color: var(--color-muted);
  font-size: 16.5px;
}

.ticket .stub {
  border-left: 2px dashed var(--color-line-strong);
  padding: 24px 20px;
  display: grid;
  align-content: space-between;
  gap: 14px;
  background: var(--tone);
  color: var(--color-on-accent);
  border-radius: 0 24px 24px 0;
}

.ticket .stub small {
  font-weight: 700;
  font-size: var(--text-xs);
  opacity: 0.7;
  display: block;
}

.ticket .stub b {
  white-space: nowrap;
  font-size: 21px;
  font-weight: var(--weight-black);
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
}

.stamp {
  justify-self: start;
  padding: 6px 12px;
  border: 2.5px solid var(--color-on-accent);
  border-radius: 10px;
  font-weight: var(--weight-black);
  font-size: 15px;
  transform: rotate(-6deg);
  letter-spacing: 0.02em;
}

.prog {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  font-size: var(--text-xs);
  font-weight: 700;
  color: var(--color-muted);
}

.prog span {
  padding-top: 8px;
  border-top: 4px solid var(--color-surface-2);
}

.prog span.on {
  border-color: var(--color-ink);
  color: var(--color-ink);
}

.reply {
  border-left: 4px solid var(--color-accent-lime);
  padding: 10px 14px;
  background: var(--color-surface-2);
  border-radius: 0 var(--radius-md) var(--radius-md) 0;
}

.reply small {
  display: block;
  font-weight: var(--weight-bold);
  font-size: var(--text-xs);
  margin-bottom: 4px;
}

.muted {
  color: var(--color-muted);
}

.list-enter-active,
.list-leave-active {
  transition: all var(--duration-slow) var(--ease-out);
}

.list-enter-from,
.list-leave-to {
  opacity: 0;
  transform: translateX(-16px);
}

@media (max-width: 900px), (pointer: coarse) {
  /* 16px: di bawah itu Safari iOS memperbesar halaman saat kolom disentuh. */
  .lookup input {
    height: 40px;
    font-size: var(--text-base);
  }
}

@media (max-width: 700px) {
  .psub-acts,
  .lookup {
    width: 100%;
  }

  .lookup input {
    flex: 1;
    min-width: 0;
  }

  .psub p {
    font-size: 17px;
  }

  .ticket .stub b {
    font-size: 18px;
  }

  .ticket {
    grid-template-columns: minmax(0, 1fr);
    -webkit-mask:
      radial-gradient(circle 14px at 0 calc(100% - 92px), #0000 98%, #000) left / 51% 100%
        no-repeat,
      radial-gradient(circle 14px at 100% calc(100% - 92px), #0000 98%, #000) right / 51% 100%
        no-repeat;
  }

  .ticket .stub {
    border-left: 0;
    border-top: 2px dashed var(--color-line-strong);
    border-radius: 0 0 24px 24px;
    grid-auto-flow: column;
    align-items: center;
    height: 92px;
    padding: 16px 20px;
  }
}

/* HP kecil: referensi, tanggal, dan cap status tetap muat dalam satu baris. */
@media (max-width: 380px) {
  .ticket .stub {
    gap: 8px;
    padding-inline: 14px;
  }

  .ticket .stub b {
    font-size: 15px;
  }

  .stamp {
    padding: 5px 8px;
    font-size: 13px;
  }
}
</style>
