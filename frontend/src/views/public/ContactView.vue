<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import BaseButton from '@/components/BaseButton.vue'
import FormField from '@/components/FormField.vue'
import FormLock from '@/components/FormLock.vue'
import PageBreadcrumb from '@/components/public/PageBreadcrumb.vue'
import { resetBreadcrumbLabel, setBreadcrumbLabel } from '@/composables/useBreadcrumb'
import { useFormState } from '@/composables/useFormState'
import { useMembers } from '@/composables/useMembers'
import { CONTACT_NEEDS, useMessages, validateContactForm } from '@/composables/useMessages'
import { usePageContent } from '@/composables/usePageContent'
import { useToast } from '@/composables/useToast'
import { fillText } from '@/content/text'

const props = defineProps({
  slug: { type: String, default: '' },
})

const router = useRouter()
const { toast } = useToast()
const { content: global } = usePageContent('global')
const { content: contactPage } = usePageContent('contact')
const { members, fetchMembers } = useMembers()
const { sending, sendError, sendFieldErrors, sendMessage } = useMessages()
const { run } = useFormState()

// Kata-kata halaman (judul, kalimat form, tombol, alur) dari CMS: konten Kontak (E9-10).
const words = computed(() => contactPage.value.form)

const form = reactive({
  to: 'tim',
  name: '',
  email: '',
  phone: '',
  need: '',
  body: '',
})

const touched = reactive({})
const tried = ref(false)
const serverBanner = ref('')
const unavailableNote = ref('')

const clientErrors = computed(() => validateContactForm(form))

const serverErrors = computed(() => {
  const mapped = {}
  const fe = sendFieldErrors.value ?? {}
  if (fe.name) mapped.name = fe.name
  if (fe.email) mapped.email = fe.email
  if (fe.phone) mapped.phone = fe.phone
  if (fe.need) mapped.need = fe.need
  if (fe.body) mapped.body = fe.body
  if (fe.to_member_id || fe.to) mapped.to = fe.to_member_id || fe.to
  return mapped
})

const errors = computed(() => ({ ...clientErrors.value, ...serverErrors.value }))

const showError = (field) => Boolean((touched[field] || tried.value) && errors.value[field])
const fieldClass = (field) => ({
  bad: showError(field),
  good: Boolean((touched[field] || tried.value) && !errors.value[field]),
})
const touch = (field) => {
  touched[field] = true
}

const bodyLength = computed(() => form.body.trim().length)

function autoWidth(text, extra = 0.6) {
  return `${Math.max(3, String(text).length * 0.56 + extra)}em`
}

function recipientName(value) {
  if (!value || value === 'tim') return global.value.identity.name
  return members.value.find((m) => m.slug === value)?.name ?? value
}

function syncTargetFromSlug() {
  unavailableNote.value = ''
  const slug = String(props.slug ?? '').trim()
  if (!slug) {
    form.to = 'tim'
    resetBreadcrumbLabel()
    return
  }

  const target = members.value.find((m) => m.slug === slug)
  if (!target) {
    if (members.value.length > 0) form.to = 'tim'
    return
  }

  if (target.available) {
    form.to = target.slug
    setBreadcrumbLabel(`Kontak ${target.name.split(' ')[0]}`)
  } else {
    form.to = 'tim'
    unavailableNote.value = fillText(words.value.unavailable, {
      nama: target.name,
      tim: global.value.identity.name,
    })
    resetBreadcrumbLabel()
  }
}

watch(() => props.slug, syncTargetFromSlug)
watch(members, syncTargetFromSlug)

function resetForm() {
  form.name = ''
  form.email = ''
  form.phone = ''
  form.need = ''
  form.body = ''
  tried.value = false
  serverBanner.value = ''
  for (const key of Object.keys(touched)) delete touched[key]
}

async function handleSubmit() {
  tried.value = true
  serverBanner.value = ''

  if (Object.keys(clientErrors.value).length > 0) {
    await nextTick()
    document
      .querySelector('.slot.bad :is(select, input, button), .story .bad textarea')
      ?.focus()
    return
  }

  const targetMember =
    form.to === 'tim' ? null : members.value.find((m) => m.slug === form.to)

  const payload = {
    to_member_id: targetMember ? targetMember.id : null,
    ...(form.to !== 'tim' && !targetMember ? { to: form.to } : {}),
    name: form.name.trim(),
    email: form.email.trim(),
    phone: form.phone.trim(),
    need: form.need,
    body: form.body.trim(),
  }

  const created = await sendMessage(payload)
  if (!created) {
    if (sendError.value?.status === 422) {
      await nextTick()
      document
        .querySelector('.slot.bad :is(select, input, button), .story .bad textarea')
        ?.focus()
      return
    }

    serverBanner.value =
      sendError.value?.message ||
      'Server tidak merespons. Isianmu tetap tersimpan, coba kirim lagi.'
    toast('Gagal mengirim pesan', { bad: true })
    window.scrollTo?.({ top: 0, behavior: 'smooth' })
    return
  }

  resetForm()
  toast('Pesan terkirim')
  await router.push({ name: 'contact-ticket', params: { refCode: created.reference } })
}

function handleCancel() {
  if (form.to && form.to !== 'tim') {
    router.push({ name: 'member-detail', params: { slug: form.to } })
    return
  }
  router.push({ name: 'home' })
}

const flowSteps = computed(() => contactPage.value.flow.items)

onMounted(() => {
  fetchMembers()
  syncTargetFromSlug()
})

onBeforeUnmount(() => {
  resetBreadcrumbLabel()
})
</script>

<template>
  <section class="page wrap">
    <PageBreadcrumb />

    <h1 class="ptitle">
      {{ contactPage.intro.title }}<br v-if="contactPage.intro.title_thin" />
      <span v-if="contactPage.intro.title_thin" class="thin">
        {{ contactPage.intro.title_thin }}
      </span>
    </h1>
    <p v-if="contactPage.intro.lede" class="intro-lede">{{ contactPage.intro.lede }}</p>

    <p v-if="unavailableNote" class="to-note">{{ unavailableNote }}</p>

    <div v-if="serverBanner" class="banner-err" role="alert">
      <AppIcon name="alert" :size="20" />
      <span>{{ serverBanner }}</span>
    </div>

    <form class="letter" novalidate @submit.prevent="run('send', handleSubmit)">
      <FormLock :locked="sending">
      <p class="sentence">
        {{ words.greeting }}
        <span class="slot" :class="{ bad: showError('to') }">
          <label class="sr-only" for="c-to">Ditujukan ke</label>
          <select
            id="c-to"
            v-model="form.to"
            :style="{ width: autoWidth(recipientName(form.to), 2) }"
          >
            <option value="tim">{{ global.identity.name }}</option>
            <option
              v-for="m in members"
              :key="m.slug"
              :value="m.slug"
              :disabled="!m.available"
            >
              {{ m.name }}{{ m.available ? '' : ' (penuh)' }}
            </option>
          </select>
          <span v-if="showError('to')" class="er" role="alert">
            <AppIcon name="alert" :size="14" />{{ errors.to }}
          </span>
        </span>,
        {{ words.name_lead }}
        <span class="slot" :class="fieldClass('name')">
          <label class="sr-only" for="c-name">Nama lengkap</label>
          <input
            id="c-name"
            v-model="form.name"
            autocomplete="name"
            :placeholder="words.name_placeholder"
            :aria-invalid="showError('name')"
            :style="{ width: autoWidth(form.name || words.name_placeholder) }"
            @blur="touch('name')"
          />
          <span v-if="showError('name')" class="er" role="alert">
            <AppIcon name="alert" :size="14" />{{ errors.name }}
          </span>
        </span>.
        {{ words.email_lead }}
        <span class="slot" :class="fieldClass('email')">
          <label class="sr-only" for="c-email">Email</label>
          <input
            id="c-email"
            v-model="form.email"
            type="email"
            autocomplete="email"
            placeholder="email@kamu.com"
            :aria-invalid="showError('email')"
            :style="{ width: autoWidth(form.email || 'email@kamu.com') }"
            @blur="touch('email')"
          />
          <span v-if="showError('email')" class="er" role="alert">
            <AppIcon name="alert" :size="14" />{{ errors.email }}
          </span>
        </span>
        {{ words.phone_lead }}
        <span class="slot" :class="fieldClass('phone')">
          <label class="sr-only" for="c-phone">Nomor HP</label>
          <input
            id="c-phone"
            v-model="form.phone"
            type="tel"
            inputmode="tel"
            autocomplete="tel"
            placeholder="08xx xxxx xxxx"
            :aria-invalid="showError('phone')"
            :style="{ width: autoWidth(form.phone || '08xx xxxx xxxx') }"
            @blur="touch('phone')"
          />
          <span v-if="showError('phone')" class="er" role="alert">
            <AppIcon name="alert" :size="14" />{{ errors.phone }}
          </span>
        </span>.
        {{ words.need_lead }}
        <span class="slot" :class="fieldClass('need')">
          <span class="chips" role="radiogroup" aria-label="Kebutuhan">
            <button
              v-for="needOption in CONTACT_NEEDS"
              :key="needOption"
              type="button"
              role="radio"
              :aria-checked="form.need === needOption"
              :class="{ on: form.need === needOption }"
              @click="
                form.need = needOption;
                touch('need')
              "
            >
              {{ needOption }}
            </button>
          </span>
          <span v-if="showError('need')" class="er" role="alert">
            <AppIcon name="alert" :size="14" />{{ errors.need }}
          </span>
        </span>
      </p>

      <div class="story">
        <FormField
          :label="words.body_label"
          for-id="c-body"
          :hint="`${bodyLength}/500`"
          :error="showError('body') ? errors.body : ''"
          :class="{ 'over-limit': bodyLength > 500 }"
        >
          <template #default="{ id, invalid, describedBy }">
            <textarea
              :id="id"
              v-model="form.body"
              class="inp story-textarea"
              :placeholder="words.body_placeholder"
              :aria-invalid="invalid"
              :aria-describedby="describedBy"
              @blur="touch('body')"
            ></textarea>
          </template>
        </FormField>

        <div class="send">
          <BaseButton
            type="submit"
            class="sendbtn"
            :loading="sending"
            :data-cursor="words.send"
          >
            <svg class="ring" viewBox="0 0 200 200" aria-hidden="true">
              <defs>
                <path
                  id="contact-ring-path"
                  d="M100 100m-88 0a88 88 0 1 1 176 0a88 88 0 1 1-176 0"
                />
              </defs>
              <text
                font-family="Urbanist, sans-serif"
                font-weight="700"
                font-size="13"
                letter-spacing="3"
                fill="currentColor"
              >
                <textPath href="#contact-ring-path">
                  {{ words.ring }} {{ words.ring }}
                </textPath>
              </text>
            </svg>
            <span class="in">
              <span v-if="sending" class="spin" aria-hidden="true"></span>
              <AppIcon v-else name="send" :size="28" />
              {{ sending ? words.sending : words.send }}
            </span>
          </BaseButton>

          <button type="button" class="cancel" @click="handleCancel">
            {{ words.cancel }}
          </button>
        </div>
      </div>
      </FormLock>
    </form>

    <div class="flow3">
      <div v-for="(step, idx) in flowSteps" :key="idx" :class="{ on: idx === 0 }">
        <b><i>{{ idx + 1 }}</i>{{ step.title }}</b>
        <p v-if="step.text">{{ step.text }}</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.intro-lede {
  margin-top: var(--space-4);
  max-width: 52ch;
  font-size: var(--text-lg);
  color: var(--color-muted);
  font-weight: var(--weight-semibold);
}

.to-note {
  margin-top: var(--space-4);
  font-weight: var(--weight-semibold);
  color: var(--color-muted);
}

.banner-err {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 14px 16px;
  border-radius: var(--radius-lg);
  background: var(--color-danger-bg);
  color: var(--color-danger);
  font-weight: 700;
  font-size: 15px;
  margin-top: 28px;
}

.sentence {
  font-size: clamp(22px, 2.9vw, 42px);
  font-weight: var(--weight-semibold);
  letter-spacing: var(--tracking-tight);
  line-height: 1.95;
  margin-top: 44px;
  max-width: 1100px;
}

.sentence .slot {
  display: inline-flex;
  flex-direction: column;
  vertical-align: baseline;
  position: relative;
  margin: 0 0.1em;
}

.sentence input,
.sentence select {
  font: inherit;
  font-weight: var(--weight-bold);
  letter-spacing: var(--tracking-tight);
  border: 0;
  border-bottom: 3px solid var(--color-line-strong);
  background: transparent;
  padding: 0 0.1em;
  line-height: 1.25;
  outline: none;
  border-radius: 0;
  transition:
    border-color var(--duration-base),
    background var(--duration-base);
  color: var(--color-ink);
  max-width: 100%;
}

.sentence select {
  appearance: none;
  cursor: pointer;
  padding-right: 0.9em;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='20' fill='none' stroke='%23888' stroke-width='2.5' stroke-linecap='round'%3E%3Cpath d='M5 8l5 5 5-5'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right center;
  background-size: 0.55em;
}

.sentence select option {
  font-size: var(--text-base);
  background: var(--color-surface);
  color: var(--color-ink);
}

.sentence input::placeholder {
  color: color-mix(in srgb, var(--color-muted) 60%, transparent);
  font-weight: var(--weight-semibold);
}

.sentence input:focus,
.sentence select:focus {
  border-color: var(--color-ink);
  background: color-mix(in srgb, var(--color-accent-lime) 45%, transparent);
}

.sentence .slot.bad input,
.sentence .slot.bad select,
.sentence .slot.bad .chips {
  border-color: var(--color-danger);
}

.sentence .slot.good input {
  border-color: var(--color-status-on);
}

.sentence .er {
  position: absolute;
  left: 0;
  top: calc(100% + 2px);
  white-space: nowrap;
  font-size: 13.5px;
  font-weight: 700;
  letter-spacing: 0;
  line-height: 1.2;
  color: var(--color-danger);
  display: flex;
  gap: 5px;
  align-items: center;
}

.sentence .chips {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 8px;
  vertical-align: middle;
  padding-bottom: 4px;
  border-bottom: 3px solid transparent;
}

.sentence .chips button {
  font-size: clamp(15px, 1.4vw, 18px);
  font-weight: 700;
  letter-spacing: 0;
  height: 42px;
  padding: 0 16px;
  border-radius: var(--radius-pill);
  border: 1.5px solid var(--color-line-strong);
  background: var(--color-surface);
  color: var(--color-ink);
  cursor: pointer;
  transition: all var(--duration-base) var(--ease-spring);
  line-height: 1;
}

.sentence .chips button:hover:not(:disabled) {
  border-color: var(--color-ink);
}

.sentence .chips button.on {
  background: var(--color-accent-lime);
  border-color: var(--color-on-accent);
  color: var(--color-on-accent);
  transform: rotate(-2deg) scale(1.04);
}

.story {
  margin-top: 40px;
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: 28px 56px;
  align-items: start;
}

.story :deep(label) {
  font-weight: var(--weight-bold);
  font-size: var(--text-lg);
}

.story.over-limit :deep(.opt),
.over-limit :deep(.opt) {
  color: var(--color-danger);
}

.story :deep(.story-textarea) {
  min-height: 200px;
  margin-top: 4px;
  padding: 18px;
  border-radius: 20px;
  font-size: var(--text-md);
  font-weight: var(--weight-regular);
}

.send {
  display: grid;
  gap: 14px;
  justify-items: start;
}

.sendbtn {
  width: clamp(150px, 16vw, 190px);
  aspect-ratio: 1;
  border-radius: 50%;
  border: 0;
  background: var(--palette-dark);
  color: var(--palette-lime);
  font-weight: var(--weight-bold);
  font-size: var(--text-lg);
  cursor: pointer;
  display: grid;
  place-items: center;
  position: relative;
  transition:
    transform 0.5s var(--ease-spring),
    background var(--duration-base);
}

.sendbtn:hover:not(:disabled, [aria-disabled='true']) {
  transform: rotate(-8deg) scale(1.05);
}

.sendbtn[aria-busy='true'] {
  cursor: progress;
}

/* Isian terkunci selama pesan dikirim: tetap terbaca, garisnya melemah. */
.sentence :is(input, select):disabled {
  border-color: var(--color-line-strong);
  color: var(--disabled-ink);
  -webkit-text-fill-color: var(--disabled-ink);
  opacity: 1;
}

.sentence .chips button:disabled:not(.on),
.cancel:disabled {
  color: var(--disabled-ink);
}

.sendbtn .in {
  display: grid;
  justify-items: center;
  gap: 6px;
}

.sendbtn svg.ring {
  position: absolute;
  inset: -8px;
  width: calc(100% + 16px);
  height: calc(100% + 16px);
  animation: spin 14s linear infinite;
  color: var(--color-ink);
}

.spin {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2.5px solid currentColor;
  border-right-color: transparent;
  animation: spin 0.7s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.cancel {
  background: none;
  border: 0;
  font-weight: 700;
  color: var(--color-muted);
  cursor: pointer;
  font-size: var(--text-base);
  text-decoration: underline;
  text-underline-offset: 4px;
}

.cancel:hover {
  color: var(--color-ink);
}

.flow3 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  margin-top: 64px;
  border-top: 1.5px solid var(--color-ink);
}

.flow3 > div {
  padding: 18px 18px 0 0;
}

.flow3 > div + div {
  padding-left: 18px;
  border-left: 1px solid var(--color-line-strong);
}

.flow3 b {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 19px;
}

.flow3 b i {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--color-surface-2);
  display: grid;
  place-items: center;
  font-style: normal;
  font-size: var(--text-sm);
}

.flow3 .on b i {
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
}

.flow3 p {
  color: var(--color-muted);
  margin-top: 6px;
}

@media (max-width: 900px) {
  .sentence {
    line-height: 2.35;
  }

  .sentence .slot {
    max-width: 100%;
    margin: 0;
  }

  /* Bidang sentuh lebih tinggi; garis bawahnya tetap sebaris dengan teks. */
  .sentence input,
  .sentence select {
    padding-block: 6px 2px;
    text-overflow: ellipsis;
  }

  .cancel {
    min-height: 44px;
  }

  .story {
    grid-template-columns: 1fr;
  }

  .send {
    grid-auto-flow: column;
    align-items: center;
    justify-content: space-between;
    width: 100%;
  }

  .sendbtn {
    width: 132px;
    font-size: 17px;
  }

  .flow3 {
    grid-template-columns: 1fr;
  }

  .flow3 > div + div {
    padding-left: 0;
    border-left: 0;
  }

  .flow3 > div {
    padding-bottom: 14px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .sendbtn svg.ring {
    animation: none;
  }
}
</style>
