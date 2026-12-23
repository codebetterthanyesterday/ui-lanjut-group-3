<script setup>
import { ref } from 'vue'
import { useWalk } from '@/composables/useWalk'

/** Cara kerja sebagai tangga: tiap tahap satu anak tangga, bola penanda naik ke tahap aktif. */
const props = defineProps({ items: { type: Array, required: true } })

const TONES = ['lime', 'sage', 'blue', 'dark']
const root = ref(null)
const { active, select, onKey } = useWalk(root, () => props.items.length)
const byMouse = (event, i) => event.pointerType === 'mouse' && active.value !== i && select(i)
</script>

<template>
  <div
    ref="root"
    class="steps"
    :class="{ dense: items.length > 5 }"
    :style="{ '--n': items.length, '--a': active }"
  >
    <span class="ball" aria-hidden="true"
      ><Transition name="num" mode="out-in"
        ><b :key="active">{{ active + 1 }}</b></Transition
      ></span
    >
    <ol @keydown="onKey">
      <li
        v-for="(s, i) in items"
        :key="i"
        class="step"
        :class="[TONES[i % 4], { on: i === active, done: i < active }]"
        :style="{ '--i': i }"
        @pointerenter="byMouse($event, i)"
        @click="select(i)"
      >
        <h3>
          <button
            type="button"
            data-step
            :aria-expanded="i === active"
            :tabindex="i === active ? 0 : -1"
          >
            <span class="n">{{ i + 1 }}</span>
            <span class="t">{{ s.title }}</span>
          </button>
        </h3>
        <div v-if="s.text" class="more">
          <p>{{ s.text }}</p>
        </div>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.steps {
  --grow: 1.7;
  --low: 230px;
  --rise: 230px;
  --move: 0.6s var(--ease-out);
  position: relative;
  margin-top: 24px;
  padding-top: 84px;
}
/* 6 sampai 8 tahap: anak tangga lebih rapat, yang aktif lebih lebar */
.steps.dense {
  --grow: 3;
  --low: 270px;
}
.dense li {
  padding: 16px 12px;
}
.dense li:not(.on) .t {
  font-size: 18px;
}
ol {
  display: flex;
  align-items: flex-end;
  height: calc(var(--low) + var(--rise));
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  --tone: var(--color-accent-lime);
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  padding: 20px;
  cursor: pointer;
  overflow: hidden;
  height: calc(var(--low) + var(--rise) * var(--i) / max(1, var(--n) - 1));
  border: 1px solid var(--pane-edge);
  border-bottom: 0;
  border-radius: 22px 0 0 0;
  background: var(--pane);
  -webkit-backdrop-filter: var(--pane-blur);
  backdrop-filter: var(--pane-blur);
  transition:
    flex-grow var(--move),
    color var(--duration-base);
}
li:last-child {
  border-top-right-radius: 22px;
}
li.sage {
  --tone: var(--color-accent-sage);
}
li.blue {
  --tone: var(--color-accent-blue);
}
li.dark {
  --tone: light-dark(var(--palette-dark), var(--panel-soft));
}
/* Warna tahap mengisi dari bawah ketika tangga dinaiki */
li::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--tone);
  transform: scaleY(0);
  transform-origin: bottom;
  transition: transform var(--move);
}
li.on::before,
li.done::before {
  transform: none;
}
li.on {
  flex-grow: var(--grow);
}
li.on,
li.done {
  color: var(--color-on-accent);
}
li.dark.on,
li.dark.done {
  color: var(--palette-paper);
}
h3 {
  font: inherit;
  letter-spacing: inherit;
}
button {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
button:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 4px;
}
.n {
  display: block;
  font-size: 15px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.t {
  display: block;
  margin-top: 8px;
  font-size: clamp(22px, 2.3vw, 34px);
  font-weight: var(--weight-thin);
  letter-spacing: -0.04em;
  line-height: 1;
  transition: font-weight var(--duration-slow);
}
li.on .t {
  font-weight: var(--weight-black);
}
.more {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows var(--move),
    opacity var(--duration-base);
}
li.on .more {
  grid-template-rows: 1fr;
  opacity: 1;
  transition-delay: 0s, 0.15s;
}
.more p {
  overflow: hidden;
  margin: 0;
  padding-top: 12px;
  font-size: 16.5px;
  line-height: 1.45;
  max-width: 32ch;
  visibility: hidden;
  transition: visibility 0.3s;
}
li.on .more p {
  visibility: visible;
}

.ball {
  position: absolute;
  z-index: 2;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  left: calc((var(--a) + var(--grow) / 2) / (var(--n) - 1 + var(--grow)) * 100%);
  bottom: calc(var(--low) + var(--rise) * var(--a) / max(1, var(--n) - 1) + 6px);
  margin-left: -30px;
  color: var(--palette-dark);
  font-size: 24px;
  background: var(--orb-ball);
  box-shadow: var(--pane-photo-shine), var(--shadow-float);
  transition:
    left var(--move),
    bottom 0.6s cubic-bezier(0.3, 1.9, 0.5, 1);
  pointer-events: none;
}
.ball b {
  font-weight: var(--weight-black);
}
.num-enter-active,
.num-leave-active {
  transition:
    opacity 0.12s,
    transform 0.2s;
}
.num-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
.num-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

@media (max-width: 900px) {
  .steps {
    padding-top: 0;
  }
  .ball {
    display: none;
  }
  ol {
    display: grid;
    height: auto;
  }
  li,
  li:last-child {
    height: auto;
    min-height: 76px;
    padding: 18px;
    border: 1px solid var(--pane-edge);
    border-right: 0;
    border-radius: 20px 0 0 0;
    margin-left: calc(var(--i) * 34% / max(1, var(--n) - 1));
    margin-right: calc(-1 * var(--gutter));
  }
  button {
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 40px;
  }
  .n {
    width: 34px;
    height: 34px;
    flex: none;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: var(--pane-hover);
  }
  li.on .n {
    background: var(--palette-dark);
    color: var(--palette-lime);
  }
  li.dark.on .n {
    background: var(--palette-lime);
    color: var(--palette-dark);
  }
  .t,
  .dense li:not(.on) .t {
    margin: 0;
    font-size: 25px;
  }
  .dense li {
    padding: 18px;
  }
}
@media (prefers-reduced-motion: reduce) {
  li,
  li::before,
  .t,
  .more,
  .more p,
  .ball {
    transition: none;
  }
}
</style>
