<script setup>
import { ref, computed } from 'vue'
import { useRoute } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import { apiFetch } from '@/composables/useApi'
import '@/assets/portal.css'
const route = useRoute()
const forgot = computed(() => route.name === 'forgot-password')
const activate = computed(() => route.name === 'activate')
const form = ref({
  email: route.query.email || '',
  token: route.params.token,
  password: '',
  password_confirmation: '',
})
const busy = ref(false),
  done = ref(false),
  error = ref('')
async function submit() {
  busy.value = true
  try {
    await apiFetch('/auth/' + route.name, { method: 'POST', body: form.value })
    done.value = true
  } catch (e) {
    error.value = e.payload?.message || e.message
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <main class="portal narrow">
    <form class="surface" @submit.prevent="submit">
      <small>3’s Studio</small>
      <h1>
        {{ activate ? 'Aktifkan akun' : forgot ? 'Lupa kata sandi' : 'Atur ulang kata sandi' }}
      </h1>
      <p v-if="done" role="status">
        {{
          forgot
            ? 'Jika akun aktif, tautan akan dikirim ke email tersebut.'
            : 'Kata sandi tersimpan. Silakan masuk.'
        }}
      </p>
      <template v-else>
        <label v-if="!activate"
          >Email login<input v-model.trim="form.email" required type="email" autocomplete="email"
        /></label>
        <template v-if="!forgot">
          <label
            >Kata sandi baru<input
              v-model="form.password"
              minlength="8"
              maxlength="72"
              type="password"
              autocomplete="new-password"
              required
          /></label>
          <label
            >Ulangi kata sandi<input
              v-model="form.password_confirmation"
              minlength="8"
              maxlength="72"
              type="password"
              autocomplete="new-password"
              required
          /></label>
        </template>
        <p v-if="error" role="alert">{{ error }}</p>
        <AppButton type="submit" :loading="busy">{{
          forgot ? 'Kirim tautan' : 'Simpan kata sandi'
        }}</AppButton>
      </template>
      <RouterLink to="/login">Kembali ke login</RouterLink>
    </form>
  </main>
</template>
