<script setup>
/** Tab Panduan: urutan demo, siapa yang bicara, apa yang dilakukan dan dikatakan. */
import { computed, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { usePresentation } from '@/composables/usePresentation'
import ApiModePicker from './ApiModePicker.vue'
import { STEPS } from './data/guide'
import { MATERIALS } from './data/modules'

defineProps({
  /** Halaman yang sedang terbuka bukan halaman langkah ini. */
  elsewhere: { type: Boolean, default: false },
})
const emit = defineEmits(['go', 'open', 'show', 'pick', 'simulate'])
const { step, script, focusId } = usePresentation()

const total = STEPS.reduce((sum, s) => sum + s.min, 0)
const current = computed(() => STEPS[step.value] ?? STEPS[0])
const stepMats = computed(() => MATERIALS.filter((m) => current.value.mats.includes(m.id)))
const listOpen = ref(false)

function go(index) {
  listOpen.value = false
  emit('go', index)
}
</script>

<template>
  <div class="guide">
    <div class="strip" :aria-label="`Sekitar ${total} menit`">
      <button
        v-for="(s, i) in STEPS"
        :key="s.title"
        type="button"
        :style="{ flexGrow: s.min }"
        :class="{ done: i < step, now: i === step }"
        :aria-label="`Langkah ${i + 1}: ${s.title}`"
        :title="`${i + 1}. ${s.title}`"
        @click="go(i)"
      ></button>
    </div>
    <button type="button" class="link all" :aria-expanded="listOpen" @click="listOpen = !listOpen">
      {{ listOpen ? 'Tutup daftar' : `Lihat ${STEPS.length} langkah, sekitar ${total} menit` }}
    </button>

    <ol v-if="listOpen" class="steps">
      <li v-for="(s, i) in STEPS" :key="s.title">
        <button type="button" :class="{ now: i === step }" @click="go(i)">
          <i>{{ i + 1 }}</i
          ><b>{{ s.title }}</b
          ><small>{{ s.speaker }}, {{ s.min }} mnt</small>
        </button>
      </li>
    </ol>

    <template v-else>
      <p class="meta">Langkah {{ step + 1 }}. {{ current.speaker }}, {{ current.min }} menit</p>
      <h2>{{ current.title }}</h2>
      <button v-if="elsewhere" type="button" class="soft" @click="emit('open')">
        Buka halaman langkah ini<AppIcon name="arrowR" :size="18" />
      </button>

      <h3>Lakukan</h3>
      <ol class="act">
        <li v-for="a in current.act" :key="a">{{ a }}</li>
      </ol>

      <div v-if="current.simulate" class="sim">
        <h3>Keadaan API</h3>
        <ApiModePicker @change="emit('simulate', $event)" />
      </div>

      <div class="row">
        <h3>Katakan</h3>
        <button type="button" class="link" :aria-pressed="!script" @click="script = !script">
          {{ script ? 'Sembunyikan' : 'Tampilkan' }}
        </button>
      </div>
      <p v-if="script" class="say">{{ current.say }}</p>

      <template v-if="stepMats.length">
        <h3>Materi yang ditunjukkan</h3>
        <ul class="mats">
          <li v-for="m in stepMats" :key="m.id">
            <button
              type="button"
              :class="{ now: focusId === m.id }"
              @click="emit(m.to ? 'show' : 'pick', m)"
            >
              <span class="badge">Modul {{ m.m }}</span
              >{{ m.title }}
              <AppIcon :name="m.to ? 'eye' : 'file'" :size="18" />
            </button>
          </li>
        </ul>
      </template>
    </template>
  </div>
</template>
