<script setup>
/** Tab Peta modul: semua materi praktikum dan tempat penerapannya. */
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { usePresentation } from '@/composables/usePresentation'
import ApiModePicker from './ApiModePicker.vue'
import { MATERIALS, MODULES } from './data/modules'

const props = defineProps({
  /** Materi yang terlihat di halaman yang sedang terbuka. */
  here: { type: Array, required: true },
})
const emit = defineEmits(['show', 'simulate'])
const { moduleFilter, focusId } = usePresentation()

const shown = computed(() => {
  if (moduleFilter.value === 'here') return props.here
  if (moduleFilter.value === 'all') return MATERIALS
  return MATERIALS.filter((m) => m.m === moduleFilter.value)
})
const groups = computed(() =>
  MODULES.map((mod) => ({ ...mod, items: shown.value.filter((m) => m.m === mod.n) })).filter(
    (g) => g.items.length,
  ),
)

function open(material) {
  if (focusId.value === material.id) focusId.value = null
  else if (props.here.includes(material)) emit('show', material)
  else focusId.value = material.id
}
</script>

<template>
  <div class="map">
    <div class="chips">
      <button type="button" :aria-pressed="moduleFilter === 'here'" @click="moduleFilter = 'here'">
        Halaman ini {{ here.length }}
      </button>
      <button type="button" :aria-pressed="moduleFilter === 'all'" @click="moduleFilter = 'all'">
        Semua {{ MATERIALS.length }}
      </button>
      <button
        v-for="m in MODULES"
        :key="m.n"
        type="button"
        :aria-pressed="moduleFilter === m.n"
        :aria-label="`Modul ${m.n}`"
        @click="moduleFilter = m.n"
      >
        {{ m.n }}
      </button>
    </div>
    <p v-if="!groups.length" class="none">
      Halaman ini belum punya penanda. Pilih nomor modul untuk melihat tempat penerapannya.
    </p>
    <section v-for="g in groups" :key="g.n">
      <h3>
        <span class="badge">Modul {{ g.n }}</span
        >{{ g.title }}
      </h3>
      <article
        v-for="m in g.items"
        :id="`mat-${m.id}`"
        :key="m.id"
        :class="{ now: focusId === m.id }"
      >
        <button type="button" class="mh" :aria-expanded="focusId === m.id" @click="open(m)">
          <b>{{ m.title }}</b
          ><AppIcon name="chevD" :size="18" class="chev" />
        </button>
        <div v-if="focusId === m.id" class="mb">
          <p>{{ m.text }}</p>
          <ul>
            <li v-for="f in m.files" :key="f">
              <code>{{ f.replace('frontend/', '') }}</code>
            </li>
          </ul>
          <ApiModePicker v-if="m.simulate" @change="emit('simulate', $event)" />
          <button
            v-if="m.to && !here.includes(m)"
            type="button"
            class="soft"
            @click="emit('show', m)"
          >
            Tunjukkan di aplikasi<AppIcon name="arrowR" :size="18" />
          </button>
        </div>
      </article>
    </section>
  </div>
</template>
