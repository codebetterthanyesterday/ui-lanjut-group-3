<script setup>
import { computed, onMounted, watch } from 'vue'
import AppButton from '@/components/AppButton.vue'
import AppIcon from '@/components/AppIcon.vue'
import UiState from '@/components/UiState.vue'
import PageBreadcrumb from '@/components/public/PageBreadcrumb.vue'
import { useMessages } from '@/composables/useMessages'
import { usePageContent } from '@/composables/usePageContent'

const props = defineProps({
  refCode: { type: String, required: true },
})

const { content: global } = usePageContent('global')
// Teks tiket dari CMS: konten Kontak, seksi Tiket terkirim (E9-10).
const { content: contactPage } = usePageContent('contact')
const words = computed(() => contactPage.value.ticket)
const { ticket, loadingTicket, ticketError, fetchTicket } = useMessages()

const hasMatchingTicket = computed(
  () =>
    ticket.value &&
    String(ticket.value.reference).toUpperCase() === String(props.refCode).toUpperCase(),
)

const displayTicket = computed(() => (hasMatchingTicket.value ? ticket.value : null))

const recipientLabel = computed(
  () => displayTicket.value?.to_member?.name ?? global.value.identity.name,
)

const formattedTime = computed(() => {
  const iso = displayTicket.value?.created_at
  if (!iso) return ''
  const date = new Date(iso)
  const d = date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
  const t = date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  return `${d}, ${t}`
})

function load() {
  return fetchTicket(props.refCode)
}

onMounted(load)
watch(() => props.refCode, load)
</script>

<template>
  <section class="page wrap">
    <PageBreadcrumb />

    <UiState
      :loading="loadingTicket && !displayTicket"
      :error="!displayTicket ? ticketError : null"
      :empty="!displayTicket"
      :rows="3"
      :error-title="words.error_title"
      :empty-title="words.empty_title"
      :empty-text="words.empty_text"
      empty-icon="inbox"
      @retry="load"
    >
      <template #empty-actions>
        <AppButton :to="{ name: 'contact' }" icon="send">Kirim pesan baru</AppButton>
      </template>

      <div v-if="displayTicket" class="ticket-wrap">
        <div class="okmark" aria-hidden="true">
          <AppIcon name="check" :size="30" :stroke-width="3" />
        </div>

        <h1 class="ptitle">{{ words.title }}</h1>
        <p v-if="words.lede" class="lede">{{ words.lede }}</p>

        <div class="receipt">
          <div class="top">
            <small>Nomor referensi</small>
            <div class="big">{{ displayTicket.reference }}</div>
          </div>
          <div class="rows">
            <div class="r">
              <span>Untuk</span>
              <b>{{ recipientLabel }}</b>
            </div>
            <div class="r">
              <span>Kebutuhan</span>
              <b>{{ displayTicket.need }}</b>
            </div>
            <div class="r">
              <span>Dikirim</span>
              <b>{{ formattedTime }}</b>
            </div>
          </div>
        </div>

        <div class="actions">
          <AppButton :to="{ name: 'home' }" variant="ghost">{{ words.home_button }}</AppButton>
          <AppButton :to="{ name: 'contact' }" variant="soft" icon="plus">
            {{ words.again_button }}
          </AppButton>
          <AppButton :to="{ name: 'messages' }" icon-right="arrowR">
            {{ words.messages_button }}
          </AppButton>
        </div>
      </div>
    </UiState>
  </section>
</template>

<style scoped>
.ticket-wrap {
  max-width: 620px;
  margin-top: var(--space-4);
  display: grid;
  gap: var(--space-4);
}

.okmark {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: var(--palette-dark);
  color: var(--palette-lime);
  display: grid;
  place-items: center;
  animation: okin 0.6s var(--ease-spring) both;
}

@keyframes okin {
  from {
    transform: scale(0) rotate(-90deg);
  }
}

.ptitle {
  margin-top: 0;
}

.lede {
  font-size: var(--text-md);
  color: var(--color-muted);
  max-width: 44ch;
}

.receipt {
  border-radius: var(--radius-2xl);
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
  overflow: hidden;
}

.receipt .top {
  padding: 20px 22px 16px;
  border-bottom: 2px dashed rgb(33 33 33 / 0.35);
}

.receipt .top small {
  font-weight: 700;
  opacity: 0.72;
}

.receipt .big {
  font-size: clamp(30px, 5vw, 42px);
  font-weight: var(--weight-black);
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
  line-height: 1.05;
  margin-top: 4px;
}

.receipt .rows {
  padding: 16px 22px 20px;
  display: grid;
  gap: 8px;
}

.receipt .r {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 15.5px;
}

.receipt .r span {
  opacity: 0.72;
  font-weight: var(--weight-semibold);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: var(--space-2);
}

@media (max-width: 600px) {
  .actions :deep(.btn) {
    flex: 1 1 auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .okmark {
    animation: none;
  }
}
</style>
