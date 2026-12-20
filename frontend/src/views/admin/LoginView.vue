<script setup>
import AppButton from '@/components/AppButton.vue'
import FormField from '@/components/FormField.vue'
import { reactive } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { safeRedirect } from '@/router/guards'

const route = useRoute()
const router = useRouter()
const { user, login, loading, error, fieldErrors } = useAuth()

const form = reactive({ email: '', password: '' })
const localErrors = reactive({ email: '', password: '' })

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
  const ok = await login(
    { email: form.email.trim(), password: form.password },
    route.name === 'login',
  )
  if (ok) {
    const dest = route.query.redirect
    const personal =
      typeof dest === 'string' && /^\/member(?:\/|$)/.test(dest) && user?.value?.member_id
    router.replace(
      personal ? dest : user?.value?.role === 'member' ? '/member' : safeRedirect(dest),
    )
  }
}
</script>

<template>
  <main class="login">
    <form class="login-card" novalidate @submit.prevent="submit">
      <h1>{{ route.name === 'login' ? 'Masuk ke Studio' : 'Masuk Admin' }}</h1>
      <p class="hint">Masuk untuk mengelola konten portofolio.</p>

      <p v-if="error && error.status !== 422" class="alert" role="alert">{{ error.message }}</p>

      <FormField
        v-slot="{ id, invalid, describedBy }"
        label="Email"
        for-id="login-email"
        :error="errorFor('email')"
        :error-role="''"
      >
        <input
          :id="id"
          v-model="form.email"
          class="inp"
          type="email"
          name="email"
          autocomplete="username"
          :aria-invalid="invalid"
          :aria-describedby="describedBy"
        />
      </FormField>

      <FormField
        v-slot="{ id, invalid, describedBy }"
        label="Kata sandi"
        for-id="login-password"
        :error="errorFor('password')"
        :error-role="''"
      >
        <input
          :id="id"
          v-model="form.password"
          class="inp"
          type="password"
          name="password"
          autocomplete="current-password"
          :aria-invalid="invalid"
          :aria-describedby="describedBy"
        />
      </FormField>

      <AppButton type="submit" block :loading="loading" icon-right="arrowR">Masuk</AppButton>
      <RouterLink :to="{ name: 'home' }" class="back">Kembali ke situs</RouterLink>
      <RouterLink to="/forgot-password">Lupa kata sandi?</RouterLink>
      <RouterLink v-if="route.name === 'admin-login'" to="/login">Masuk sebagai anggota</RouterLink>
    </form>
  </main>
</template>

<style scoped>
.login {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 1.5rem;
}

.login-card {
  width: min(100%, 380px);
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.login-card h1 {
  margin: 0;
}

.hint {
  margin: 0 0 1rem;
}

.login-card input {
  font: inherit;
  padding: 0.625rem 0.75rem;
}

.field-error {
  min-height: 1.25em;
  margin-bottom: 0.5rem;
}

.back {
  margin-top: 1rem;
  text-align: center;
}
</style>
