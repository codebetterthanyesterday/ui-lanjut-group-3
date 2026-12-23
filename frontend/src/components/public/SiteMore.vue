<script setup>
/**
 * Lembar "Lainnya" dari dock HP. Hanya memuat yang tidak ada di dock dan header HP, supaya
 * tidak ada tautan yang dobel: sisa menu header (mis. Tentang), daftar anggota, masuk admin.
 * Props: open, items, members, adminLabel. Emit: close.
 */
import { RouterLink, useRoute } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import AppModal from '@/components/AppModal.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'

defineProps({
  open: { type: Boolean, default: false },
  items: { type: Array, default: () => [] },
  members: { type: Array, default: () => [] },
  adminLabel: { type: String, default: 'Masuk admin' },
})
defineEmits(['close'])

const route = useRoute()
const isActive = (item) => item.match.includes(route.name)
</script>

<template>
  <AppModal :open="open" title="Lainnya" @close="$emit('close')">
    <!-- Klik tautan menutup lembar, termasuk bila tujuannya halaman yang sedang dibuka. -->
    <div class="more" @click="$event.target.closest('a') && $emit('close')">
      <nav v-if="items.length" class="links" aria-label="Tautan lain">
        <RouterLink
          v-for="item in items"
          :key="item.name"
          :to="{ name: item.name }"
          :class="{ active: isActive(item) }"
        >
          {{ item.label }}
        </RouterLink>
      </nav>

      <section v-if="members.length" aria-labelledby="more-members">
        <h4 id="more-members">Anggota</h4>
        <ul>
          <li v-for="m in members" :key="m.slug">
            <RouterLink :to="{ name: 'member-detail', params: { slug: m.slug } }" class="member">
              <MemberAvatar :member="m" />
              <span class="who">
                <b>{{ m.name }}</b>
                <small>{{ m.role }}</small>
              </span>
              <span class="dot" :class="{ off: !m.available }">
                <span class="sr-only">{{ m.available ? 'Menerima proyek' : 'Sedang sibuk' }}</span>
              </span>
            </RouterLink>
          </li>
        </ul>
      </section>

      <RouterLink :to="{ name: 'login' }" class="login">
        <AppIcon name="user" />{{ adminLabel }}
      </RouterLink>
    </div>
    <template #footer><span></span></template>
  </AppModal>
</template>

<style scoped>
.more {
  display: grid;
  gap: var(--space-5);
  padding: 12px 24px 0;
}

.more a {
  text-decoration: none;
}

.links {
  display: grid;
}

.links a {
  display: flex;
  align-items: center;
  min-height: 48px;
  font-size: var(--text-xl);
  font-weight: var(--weight-bold);
  letter-spacing: -0.03em;
}

.links a.active {
  width: fit-content;
  margin-inline: -10px;
  padding-inline: 10px;
  border-radius: var(--radius-md);
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
}

h4 {
  margin-bottom: 4px;
  color: var(--color-muted);
  font-size: var(--text-sm);
}

ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.member {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
}

.member :deep(.av) {
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 50%;
}

.who {
  flex: 1;
  min-width: 0;
  line-height: 1.3;
}

.who b,
.who small {
  display: block;
}

.who small {
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.dot {
  flex: none;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--color-status-on);
}

.dot.off {
  background: var(--color-status-off);
}

.login {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 52px;
  border-top: 1px solid var(--color-line);
  font-weight: var(--weight-semibold);
}
</style>
