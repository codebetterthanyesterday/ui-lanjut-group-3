<script setup>
/** Tab Penilaian: komponen nilai tugas besar beserta bukti yang bisa ditunjukkan. */
import AppIcon from '@/components/AppIcon.vue'
import { usePresentation } from '@/composables/usePresentation'
import { MATERIALS, MODULES } from './data/modules'
import { CONTRIBUTION, RUBRIC } from './data/rubric'

const emit = defineEmits(['module', 'jump'])
const { openRubric } = usePresentation()
const countOf = (n) => MATERIALS.filter((m) => m.m === n).length
</script>

<template>
  <div class="rub">
    <div class="weights">
      <button
        v-for="r in RUBRIC"
        :key="r.key"
        type="button"
        :class="[r.tone, { now: openRubric === r.key }]"
        :style="{ flexGrow: r.weight }"
        :aria-label="`${r.title}, ${r.weight} persen`"
        @click="openRubric = r.key"
      >
        {{ r.weight }}%
      </button>
    </div>

    <section v-for="r in RUBRIC" :key="r.key" class="fold">
      <button
        type="button"
        class="fold-h"
        :aria-expanded="openRubric === r.key"
        @click="openRubric = openRubric === r.key ? null : r.key"
      >
        <i :class="r.tone"></i><b>{{ r.title }}</b
        ><span>{{ r.weight }}%</span>
        <AppIcon name="chevD" :size="18" class="chev" />
      </button>
      <div v-if="openRubric === r.key" class="fold-b">
        <ul v-if="r.key === 'modul'" class="mods">
          <li v-for="m in MODULES" :key="m.n">
            <button type="button" @click="emit('module', m.n)">
              <span class="badge">Modul {{ m.n }}</span>
              <span class="t"
                ><b>{{ m.title }}</b
                ><small>{{ countOf(m.n) }} materi, dijelaskan {{ m.speaker }}</small></span
              >
              <AppIcon name="chevR" :size="18" />
            </button>
          </li>
        </ul>
        <div v-for="it in r.items" :key="it.title" class="crit">
          <b>{{ it.title }}</b>
          <p v-if="it.proof">{{ it.proof }}</p>
          <code v-if="it.cmd">{{ it.cmd }}</code>
          <template v-if="it.table">
            <table>
              <thead>
                <tr>
                  <th>Anggota</th>
                  <th>Tugas</th>
                  <th>PR</th>
                  <th>Commit</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="c in CONTRIBUTION" :key="c[0]">
                  <td>{{ c[0] }}</td>
                  <td>{{ c[1] }}/{{ c[2] }}</td>
                  <td>{{ c[3] }}</td>
                  <td>{{ c[4] }}</td>
                </tr>
              </tbody>
            </table>
            <small class="foot">Per 22 Desember 2026, dari docs/rekap-scrum.md.</small>
          </template>
          <a v-if="it.link" :href="it.link" target="_blank" rel="noopener">{{ it.linkText }}</a>
          <button v-if="it.step != null" type="button" class="link" @click="emit('jump', it.step)">
            Buka langkah {{ it.step + 1 }}
          </button>
        </div>
        <small v-if="r.note" class="foot">{{ r.note }}</small>
      </div>
    </section>
  </div>
</template>
