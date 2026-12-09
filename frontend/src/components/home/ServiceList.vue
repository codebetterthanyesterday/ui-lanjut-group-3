<script setup>
import MemberAvatar from '@/components/MemberAvatar.vue'

/** Daftar layanan; avatar diambil dari anggota yang slug-nya tercantum di service.who. */
const props = defineProps({
  /** { title, title_thin, subtitle } judul seksi dari CMS */
  heading: { type: Object, required: true },
  services: { type: Array, required: true },
  members: { type: Array, default: () => [] },
})

const peopleOf = (service) =>
  (service.who ?? []).map((slug) => props.members.find((m) => m.slug === slug)).filter(Boolean)
</script>

<template>
  <div class="services">
    <div class="stick">
      <h2 class="h2">
        {{ heading.title }}<br /><span class="thin">{{ heading.title_thin }}</span>
      </h2>
      <p v-if="heading.subtitle" class="sub">{{ heading.subtitle }}</p>
    </div>
    <div>
      <div v-for="(s, i) in services" :key="i" class="svc">
        <h3>{{ s.title }}</h3>
        <div class="avs">
          <MemberAvatar v-for="m in peopleOf(s)" :key="m.slug" :member="m" round />
        </div>
        <p>{{ s.text }}</p>
        <div class="tag">
          <span v-for="t in s.tags" :key="t" class="chip">{{ t }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.services {
  display: grid;
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
  gap: 32px 64px;
  align-items: start;
}

.stick {
  position: sticky;
  top: 110px;
}

.h2 {
  font-size: clamp(40px, 6.4vw, 96px);
  font-weight: var(--weight-black);
  letter-spacing: -0.05em;
  line-height: 0.9;
}

.thin {
  font-weight: var(--weight-thin);
}

.sub {
  color: var(--color-muted);
  margin-top: 18px;
  font-size: 17px;
  max-width: 30ch;
}

.svc {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px 24px;
  padding: 28px 0;
  border-top: 1.5px solid var(--color-ink);
}

.svc:last-child {
  border-bottom: 1.5px solid var(--color-ink);
}

.svc h3 {
  font-size: clamp(30px, 3.6vw, 52px);
  font-weight: var(--weight-bold);
  letter-spacing: -0.04em;
  transition: transform 0.5s var(--ease-out);
}

.svc:hover h3 {
  transform: translateX(12px);
}

.svc p {
  grid-column: 1 / -1;
  color: var(--color-muted);
  font-size: 17px;
  max-width: 52ch;
}

.avs {
  display: flex;
  align-self: center;
}

.avs :deep(.av) {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  box-shadow: 0 0 0 2.5px var(--color-bg);
  margin-left: -9px;
}

.avs :deep(.av:first-child) {
  margin-left: 0;
}

.tag {
  grid-column: 1 / -1;
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.chip {
  display: inline-flex;
  align-items: center;
  height: 28px;
  padding: 0 11px;
  border-radius: var(--radius-pill);
  font-size: var(--text-xs);
  font-weight: 700;
  box-shadow: inset 0 0 0 1.5px var(--color-line-strong);
  white-space: nowrap;
}

@media (max-width: 900px) {
  .services {
    grid-template-columns: 1fr;
  }

  .stick {
    position: static;
  }
}
</style>
