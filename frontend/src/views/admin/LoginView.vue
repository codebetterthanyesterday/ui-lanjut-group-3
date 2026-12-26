<script setup>
import BaseButton from '@/components/BaseButton.vue'
import FormField from '@/components/FormField.vue'
import FormLock from '@/components/FormLock.vue'
import AuthShell from '@/components/AuthShell.vue'
import AppIcon from '@/components/AppIcon.vue'
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { roleRedirect } from '@/router/guards'

const route = useRoute()
const router = useRouter()
const { user, login, loading, error, fieldErrors } = useAuth()

const form = reactive({ email: '', password: '' })
const localErrors = reactive({ email: '', password: '' })
const passwordVisible = ref(false)

const slideProgress = ref(0)
const sliding = ref(false)
const slider = ref(null)
const slideWidth = ref(0)
let pointerStart = 0
let blockClick = false
function slideStart(event) {
  if (loading.value || event.button !== 0 || !event.target.closest('.slide-thumb')) return
  sliding.value = true
  pointerStart = event.clientX - slideProgress.value * slideRange()
  slideWidth.value = slider.value?.clientWidth ?? 0
  slider.value?.setPointerCapture(event.pointerId)
  event.preventDefault()
}
function slideRange() {
  return Math.max(1, (slider.value?.clientWidth ?? 0) - 64)
}
function slideMove(event) {
  if (!sliding.value) return
  slideProgress.value = Math.max(0, Math.min(1, (event.clientX - pointerStart) / slideRange()))
}
function slideEnd(event) {
  if (!sliding.value) return
  slideMove(event)
  const completed = event.type !== 'pointercancel' && slideProgress.value >= 0.82
  sliding.value = false
  blockClick = completed || slideProgress.value > 0.04
  if (completed) slider.value?.closest('form')?.requestSubmit()
  else slideProgress.value = 0
  setTimeout(
    () => {
      blockClick = false
      slideProgress.value = 0
    },
    completed ? 450 : 0,
  )
}
function slideClick(event) {
  if (!blockClick) return
  event.preventDefault()
  event.stopPropagation()
}

function validate() {
  localErrors.email = form.email.trim() ? '' : 'Email wajib diisi.'
  localErrors.password = form.password ? '' : 'Kata sandi wajib diisi.'
  return !localErrors.email && !localErrors.password
}

function errorFor(field) {
  return localErrors[field] || fieldErrors.value[field] || ''
}

async function submit() {
  if (!validate()) return
  if (loading.value) return
  const ok = await login({ email: form.email.trim(), password: form.password })
  if (ok) router.replace(roleRedirect(route.query.redirect, user.value))
}
</script>

<template>
  <AuthShell title="Masuk ke Studio">
    <form class="login-card auth-form" novalidate @submit.prevent="submit">
      <div class="form-heading">
        <h2 id="login-title">Selamat datang.</h2>
        <p>Gunakan email dan kata sandi akunmu.</p>
      </div>
      <p v-if="error && error.status !== 422" class="alert" role="alert">
        {{ error.message }}
      </p>
      <FormLock :locked="loading">
        <FormField
          v-slot="{ id, invalid, describedBy }"
          label="Email"
          for-id="login-email"
          :error="errorFor('email')"
          :error-role="''"
        >
          <input
            :id="id"
            v-model.trim="form.email"
            class="inp"
            type="email"
            name="email"
            autocomplete="username"
            placeholder="nama@email.com"
            :aria-invalid="invalid"
            :aria-describedby="describedBy"
            @input="localErrors.email = ''"
          />
        </FormField>
        <FormField
          v-slot="{ id, invalid, describedBy }"
          label="Kata sandi"
          for-id="login-password"
          :error="errorFor('password')"
          :error-role="''"
        >
          <div class="password-wrap">
            <input
              :id="id"
              v-model="form.password"
              class="inp"
              :type="passwordVisible ? 'text' : 'password'"
              name="password"
              autocomplete="current-password"
              placeholder="Masukkan kata sandi"
              :aria-invalid="invalid"
              :aria-describedby="describedBy"
              @input="localErrors.password = ''"
            />
            <button
              type="button"
              class="reveal-toggle"
              :aria-label="passwordVisible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
              :aria-pressed="passwordVisible"
              @click="passwordVisible = !passwordVisible"
            >
              <AppIcon :name="passwordVisible ? 'eyeOff' : 'eye'" :size="21" />
            </button>
          </div>
        </FormField>
      </FormLock>
      <RouterLink to="/forgot-password" class="forgot">Lupa kata sandi?</RouterLink>
      <BaseButton
        :ref="(button) => (slider = button?.$el ?? null)"
        type="submit"
        class="slide-submit"
        aria-label="Masuk"
        :class="{ dragging: sliding }"
        :loading="loading"
        :style="{ '--slide-progress': slideProgress, '--slide-width': slideWidth + 'px' }"
        @pointerdown="slideStart"
        @pointermove="slideMove"
        @pointerup="slideEnd"
        @pointercancel="slideEnd"
        @click="slideClick"
      >
        <span class="slide-fill" aria-hidden="true"></span>
        <span class="slide-thumb" aria-hidden="true"><AppIcon name="arrowR" :size="22" /></span>
        <span class="slide-label">{{ loading ? 'Memproses…' : 'Geser untuk masuk' }}</span>
        <span class="slide-hint" aria-hidden="true">atau ketuk</span>
      </BaseButton>
    </form>
    <RouterLink to="/" class="back"
      ><AppIcon name="arrowL" :size="18" /> Kembali ke situs</RouterLink
    >
  </AuthShell>
</template>

<style scoped>
.login-card {
  display: grid;
  gap: var(--space-4);
  width: min(100%, 440px);
}
.form-heading {
  margin-bottom: var(--space-5);
}
.form-heading h2 {
  font-size: clamp(36px, 3.3vw, 56px);
  letter-spacing: -0.055em;
  line-height: 1;
}
.form-heading p {
  color: var(--color-muted);
  margin-top: var(--space-3);
}
.login-card :deep(.field) {
  min-width: 0;
}
.forgot {
  justify-self: end;
  font-size: var(--text-sm);
  font-weight: var(--weight-semibold);
  color: var(--color-ink);
  text-underline-offset: 4px;
}
.alert {
  background: var(--color-danger-bg);
  color: var(--color-danger);
  border-radius: var(--radius-lg);
  padding: var(--space-3);
}
.back {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-muted);
  font-weight: var(--weight-semibold);
  text-decoration: none;
}
.back:hover,
.forgot:hover {
  color: var(--color-ink);
}
.login-footer {
  grid-column: 2;
  border-top: 1px solid var(--color-line);
  color: var(--color-muted);
  font-size: var(--text-xs);
}

.password-wrap {
  position: relative;
  min-width: 0;
}
.password-wrap .inp {
  padding-right: 64px;
}
.reveal-toggle {
  position: absolute;
  right: 4px;
  top: 50%;
  transform: translateY(-50%);
  display: grid;
  place-items: center;
  width: 48px;
  height: 44px;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-ink);
  cursor: pointer;
}
.reveal-toggle:hover {
  background: var(--color-surface-2);
}
.reveal-toggle:focus-visible,
.slide-submit:focus-visible {
  outline: 3px solid var(--color-status-on);
  outline-offset: 3px;
}
.slide-submit {
  --slide-progress: 0;
  position: relative;
  isolation: isolate;
  width: 100%;
  height: 68px;
  padding: 0 88px;
  border: 1px solid var(--color-primary);
  border-radius: var(--radius-pill);
  overflow: hidden;
  background: var(--color-primary);
  color: var(--color-on-primary);
  font: inherit;
  font-weight: var(--weight-bold);
  cursor: pointer;
  touch-action: pan-y;
  user-select: none;
}
.slide-submit[aria-busy='true'] {
  cursor: progress;
}
.slide-fill {
  position: absolute;
  z-index: -1;
  inset: 0;
  background: var(--color-accent-lime);
  transform: scaleX(var(--slide-progress));
  transform-origin: left;
  transition: transform 220ms ease-out;
}
.slide-thumb {
  position: absolute;
  left: 6px;
  top: 6px;
  bottom: 6px;
  width: 54px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
  transform: translateX(calc(var(--slide-progress) * (var(--slide-width) - 68px)));
  transition: transform 220ms ease-out;
}
.slide-label {
  display: block;
  white-space: nowrap;
}
.slide-hint {
  position: absolute;
  right: 22px;
  top: 50%;
  transform: translateY(-50%);
  opacity: 0.65;
  font-size: var(--text-xs);
  font-weight: var(--weight-semibold);
}
.slide-submit.dragging .slide-thumb,
.slide-submit.dragging .slide-fill {
  transition: none;
}
.slide-submit:hover:not([aria-disabled='true'], .dragging) .slide-thumb {
  transform: translateX(5px);
}
@media (prefers-reduced-motion: reduce) {
  .slide-thumb,
  .slide-fill {
    animation: none !important;
    transition: none !important;
  }
}

@media (pointer: coarse) {
  .back,
  .forgot {
    display: inline-flex;
    min-height: 44px;
    align-items: center;
  }
}

@media (max-width: 600px) {
  .form-heading {
    margin-bottom: var(--space-2);
  }
  .form-heading h2 {
    font-size: var(--text-3xl);
  }
}
</style>

<style scoped src="@/assets/auth-form.css"></style>
