<script setup>
/** Isi bingkai pratinjau: halaman proyek publik dengan isi yang belum terbit. */
import { onMounted, ref } from 'vue'
import UiState from '@/components/UiState.vue'
import { apiFetch } from '@/composables/useApi'
import ProjectDetailView from '@/views/public/ProjectDetailView.vue'

const props = defineProps({ id: { type: String, required: true } })
const project = ref(null)
const error = ref('')

async function load() {
  error.value = ''
  try {
    const { data } = await apiFetch(`/member/team-projects/${props.id}`)
    // Seperti di situs, hanya kontributor yang sudah setuju yang tampil.
    project.value = { ...data, members: data.members.filter((m) => m.status === 'accepted') }
  } catch (err) {
    error.value = err.message
  }
}
onMounted(load)
</script>

<template>
  <ProjectDetailView v-if="project" :slug="project.slug" :preview="project" />
  <UiState v-else :loading="!error" :error="error" @retry="load" />
</template>
