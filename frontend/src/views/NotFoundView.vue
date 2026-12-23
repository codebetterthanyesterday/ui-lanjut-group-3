<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import { usePageContent } from '@/composables/usePageContent'
import { splitText } from '@/content/text'

const route = useRoute()
const { content } = usePageContent('not-found')
const message = computed(() => content.value.message)
// {alamat} diganti alamat yang dibuka, ditampilkan sebagai <code>.
const text = computed(() => splitText(message.value.text, 'alamat'))
</script>

<template>
  <section class="page not-found">
    <p v-if="message.code" class="code">{{ message.code }}</p>
    <h1>{{ message.title }}</h1>
    <p>
      {{ text.before }}<code v-if="text.found">{{ route.fullPath }}</code
      >{{ text.after }}
    </p>
    <AppButton :to="{ name: 'home' }" icon="home">{{ message.button }}</AppButton>
  </section>
</template>

<style scoped>
.not-found {
  text-align: center;
  padding-block: 4rem;
}

h1 {
  font-size: clamp(1.6rem, 7vw, 2rem);
  text-wrap: balance;
}

.not-found code {
  overflow-wrap: anywhere;
}

.not-found p:not(.code) {
  margin-bottom: var(--space-5);
}

.code {
  font-size: 4rem;
  font-weight: 900;
  margin: 0;
}
</style>
