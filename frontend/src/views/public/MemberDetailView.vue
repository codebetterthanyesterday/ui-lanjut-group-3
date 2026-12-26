<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppButton from '@/components/AppButton.vue'
import EmptyState from '@/components/EmptyState.vue'
import MemberAvatar from '@/components/MemberAvatar.vue'
import ProjectCard from '@/components/ProjectCard.vue'
import SkeletonBlock from '@/components/SkeletonBlock.vue'
import PageBreadcrumb from '@/components/public/PageBreadcrumb.vue'
import { resetBreadcrumbLabel, setBreadcrumbLabel } from '@/composables/useBreadcrumb'
import { useMember } from '@/composables/useMembers'
import { usePageContent } from '@/composables/usePageContent'

import { fillText } from '@/content/text'
import { setRouteImage } from '@/router/title'
import OrgLogo from '@/components/OrgLogo.vue'
import RichText from '@/components/RichText.vue'

const { content: global } = usePageContent('global')
const { content } = usePageContent('member-detail')
const page = computed(() => content.value)

const props = defineProps({
  slug: { type: String, required: true },
  preview: { type: Object, default: null },
})

const TAB_KEYS = ['about', 'projects', 'experiences']

const route = useRoute()
const router = useRouter()
const { member: published, loading, loaded, error, fetchMember } = useMember()

const member = computed(() => props.preview ?? published.value)
const activeSlug = ref('')
const tab = ref(0)
const tabsEl = ref(null)
const thumbStyle = reactive({ left: '0px', width: '0px' })

const isNotFound = computed(() => error.value?.status === 404)

const nameParts = computed(() => {
  const parts = String(member.value?.name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  return [parts[0] ?? '', parts.slice(1).join(' ')]
})

const unavailableReason = computed(
  () =>
    `Kalender ${nameParts.value[0]} sedang penuh. Kamu tetap bisa menulis ke tim lewat halaman Kontak.`,
)
// {nama} diganti nama depan anggota.
const contactLabel = computed(() =>
  fillText(page.value.labels.contact_button, { nama: nameParts.value[0] }),
)

const projectsList = computed(() => member.value?.projects ?? [])
const experiencesList = computed(() => member.value?.experiences ?? [])
const skillsList = computed(() => member.value?.skills ?? [])

const tabs = computed(() => [
  { key: 'about', label: page.value.labels.about_tab, count: null },
  { key: 'projects', label: page.value.labels.projects_tab, count: projectsList.value.length },
  {
    key: 'experiences',
    label: page.value.labels.experiences_tab,
    count: experiencesList.value.length,
  },
])

const socialLinks = computed(() => {
  const s = member.value?.socials ?? {}
  const list = []
  if (s.github) {
    const handle = s.github.replace(/^@/, '')
    list.push({
      label: 'GitHub',
      text: `@${handle}`,
      href: s.github.startsWith('http') ? s.github : `https://github.com/${handle}`,
    })
  }
  if (s.linkedin) {
    list.push({
      label: 'LinkedIn',
      text: 'LinkedIn',
      href: s.linkedin.startsWith('http') ? s.linkedin : `https://linkedin.com/in/${s.linkedin}`,
    })
  }
  if (s.instagram) {
    const handle = s.instagram.replace(/^@/, '')
    list.push({
      label: 'Instagram',
      text: `@${handle}`,
      href: s.instagram.startsWith('http') ? s.instagram : `https://instagram.com/${handle}`,
    })
  }
  if (s.website) {
    list.push({ label: 'Situs web', text: s.website.replace(/^https?:\/\//, ''), href: s.website })
  }
  return list
})

function skillName(skill) {
  if (typeof skill === 'string') return skill
  if (Array.isArray(skill)) return String(skill[0] ?? '')
  return String(skill?.name ?? '')
}

function skillLevel(skill) {
  if (Array.isArray(skill)) return Number(skill[1] ?? 0)
  return Number(skill?.level ?? 0)
}

function syncTabFromQuery(queryTab) {
  const index = TAB_KEYS.indexOf(String(queryTab ?? ''))
  tab.value = index >= 0 ? index : 0
}

function selectTab(index) {
  tab.value = index
  const key = TAB_KEYS[index]
  const nextQuery = { ...route.query }
  if (key && key !== 'about') nextQuery.tab = key
  else delete nextQuery.tab
  router.replace({ query: nextQuery })
}

function updateThumb() {
  const button = tabsEl.value?.querySelectorAll('button')[tab.value]
  if (button) {
    thumbStyle.left = `${button.offsetLeft}px`
    thumbStyle.width = `${button.offsetWidth}px`
  }
}

async function load(slug) {
  if (props.preview) return
  activeSlug.value = slug
  resetBreadcrumbLabel()

  const payload = await fetchMember(slug)
  if (activeSlug.value !== slug || !payload?.data) return

  setBreadcrumbLabel(payload.data.name)
  await nextTick()
  updateThumb()
}

watch(() => props.slug, load, { immediate: true })
// Gambar berbagi (E10-04): foto anggota dipakai bila SEO halaman tidak punya gambar.
watch(member, (value) => setRouteImage(value?.photo), { immediate: true })
watch(() => route.query.tab, syncTabFromQuery, { immediate: true })
watch([tab, member], () => nextTick(updateThumb), { deep: true })

onMounted(() => {
  nextTick(updateThumb)
  window.addEventListener('resize', updateThumb)
})

onBeforeUnmount(() => {
  resetBreadcrumbLabel()
  window.removeEventListener('resize', updateThumb)
})
</script>

<template>
  <section class="page wrap">
    <!-- Loading -->
    <div
      v-if="!preview && (loading || (!loaded && !error))"
      class="prof"
      aria-busy="true"
      aria-label="Memuat profil anggota"
    >
      <span class="sr-only">Memuat profil {{ slug }}...</span>
      <div class="sk-left">
        <SkeletonBlock style="height: 120px; width: 80%" />
        <SkeletonBlock style="height: 110px; width: 60%" />
        <SkeletonBlock style="height: 24px; width: 40%" />
      </div>
      <SkeletonBlock class="sk-pic" />
    </div>

    <!-- 404 -->
    <div v-else-if="isNotFound" class="nf">
      <p class="nf-code" aria-hidden="true"><span>4</span><span>0</span><span>4</span></p>
      <h1>{{ page.not_found.title }}</h1>
      <p class="nf-text">{{ fillText(page.not_found.text, { slug }) }}</p>
      <AppButton :to="{ name: 'team' }" icon="arrowL">{{ page.not_found.button }}</AppButton>
    </div>

    <!-- Error -->
    <EmptyState
      v-else-if="error"
      err
      icon="alert"
      :title="page.not_found.error_title"
      :text="`Permintaan profil “${slug}” gagal. ${error.message}`"
    >
      <AppButton icon="refresh" @click="load(slug)">Coba lagi</AppButton>
    </EmptyState>

    <!-- Data -->
    <template v-else-if="member">
      <PageBreadcrumb v-if="!preview" />

      <div class="prof">
        <div>
          <h1 class="pname">
            {{ nameParts[0] }}
            <span v-if="nameParts[1]" class="thin">{{ nameParts[1] }}</span>
          </h1>

          <div class="prole">
            <span>{{ member.role }}</span>
            <span class="chip" :class="member.available ? 'sage' : 'lime'">
              <span class="dot" :class="{ off: !member.available, pulse: member.available }"></span>
              {{ member.available ? 'Menerima proyek baru' : 'Kalender sedang penuh' }}
            </span>
          </div>

          <p v-if="member.bio" class="pbio">“{{ member.bio }}”</p>

          <div class="m-acts">
            <AppButton
              v-if="!member.available"
              variant="soft"
              disabled
              :disabled-reason="unavailableReason"
              icon="clock"
            >
              {{ page.labels.unavailable }}
            </AppButton>
            <AppButton
              v-else
              :to="{ name: 'contact', params: { slug: member.slug } }"
              variant="accent"
              icon="send"
            >
              {{ contactLabel }}
            </AppButton>
            <AppButton v-if="member.cv_url" :href="member.cv_url" variant="soft" icon="download">
              Unduh CV
            </AppButton>
          </div>

          <div class="spec">
            <div>
              <small>Kota</small>
              <b>{{ member.city || 'Indonesia' }}</b>
            </div>
            <div>
              <small>Email</small>
              <b class="mail">{{ member.email || global.contact.email }}</b>
            </div>
            <div>
              <small>GitHub</small>
              <b>
                <a
                  v-if="member.socials?.github"
                  :href="
                    member.socials.github.startsWith('http')
                      ? member.socials.github
                      : `https://github.com/${member.socials.github.replace(/^@/, '')}`
                  "
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  @{{ member.socials.github.replace(/^@/, '') }}
                </a>
                <template v-else>—</template>
              </b>
            </div>
            <div>
              <small>Proyek aktif</small>
              <b>{{ projectsList.length }}</b>
            </div>
          </div>

          <div ref="tabsEl" class="tabs" role="tablist" aria-label="Bagian profil">
            <button
              v-for="(t, i) in tabs"
              :key="t.key"
              type="button"
              role="tab"
              :aria-selected="tab === i"
              :class="{ on: tab === i }"
              @click="selectTab(i)"
            >
              {{ t.label }}<sup v-if="t.count != null">{{ t.count }}</sup>
            </button>
            <span class="thumb" :style="thumbStyle" aria-hidden="true"></span>
          </div>

          <div class="tabpane">
            <Transition name="fade" mode="out-in">
              <!-- Tab Tentang -->
              <div v-if="tab === 0" key="about" role="tabpanel">
                <div v-if="member.about" class="blk">
                  <RichText class="about" :html="member.about_html" :text="member.about" />
                </div>

                <div v-if="skillsList.length" class="blk">
                  <h2>{{ page.labels.skills }}</h2>
                  <div>
                    <div v-for="s in skillsList" :key="skillName(s)" class="meter">
                      <b>{{ skillName(s) }}</b>
                      <div class="seg10" :aria-label="`${skillName(s)} ${skillLevel(s)} dari 100`">
                        <i
                          v-for="n in 10"
                          :key="n"
                          :class="{ on: n <= Math.round(skillLevel(s) / 10) }"
                          :style="{ animationDelay: `${n * 40}ms` }"
                        ></i>
                      </div>
                      <span>{{ skillLevel(s) }}</span>
                    </div>
                  </div>
                </div>

                <div v-if="socialLinks.length" class="blk">
                  <h2>{{ page.labels.links }}</h2>
                  <div class="social-row">
                    <a
                      v-for="link in socialLinks"
                      :key="link.label"
                      :href="link.href"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="social-pill"
                    >
                      <small>{{ link.label }}</small>
                      <b>{{ link.text }}</b>
                    </a>
                  </div>
                </div>
              </div>

              <!-- Tab Proyek -->
              <div v-else-if="tab === 1" key="projects" role="tabpanel">
                <div v-if="projectsList.length" class="works two">
                  <ProjectCard v-for="p in projectsList" :key="p.slug || p.id" :project="p" />
                </div>
                <EmptyState
                  v-else
                  icon="grid"
                  title="Belum ada proyek"
                  text="Anggota ini belum terhubung ke proyek aktif."
                />
              </div>

              <!-- Tab Pengalaman -->
              <div v-else key="experiences" role="tabpanel">
                <div v-if="experiencesList.length" class="tl">
                  <div
                    v-for="exp in experiencesList"
                    :key="exp.id || `${exp.period}-${exp.title}`"
                    class="tl-i"
                  >
                    <span class="yr">{{ exp.period }}</span>
                    <div class="tl-body">
                      <!-- Logo organisasi (E10-06); placeholder inisial bernada tone anggota. -->
                      <OrgLogo :logo="exp.logo" :org="exp.org" :tone="member.tone" />
                      <div>
                        <h3>{{ exp.title }}</h3>
                        <div class="org">{{ exp.org }}</div>
                        <RichText
                          class="exp-text"
                          :html="exp.description_html"
                          :text="exp.description"
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <EmptyState
                  v-else
                  icon="clock"
                  title="Belum ada pengalaman"
                  text="Riwayat pengalaman belum ditambahkan."
                />
              </div>
            </Transition>
          </div>
        </div>

        <aside class="pside">
          <div class="pic">
            <MemberAvatar :member="member" />
            <span class="chip">
              <span class="dot" :class="{ off: !member.available }"></span>
              {{ member.available ? 'Tersedia' : 'Penuh' }}
            </span>
          </div>

          <div class="mini">
            <span class="muted mini-k">Portofolio anggota</span>
            <span class="mini-r">{{ member.role }}</span>
            <span class="muted mini-c">{{ member.city || 'Indonesia' }}, Indonesia</span>
          </div>

          <div class="acts">
            <AppButton
              v-if="!member.available"
              variant="soft"
              block
              disabled
              :disabled-reason="unavailableReason"
              icon="clock"
            >
              {{ page.labels.unavailable }}
            </AppButton>
            <AppButton
              v-else
              :to="{ name: 'contact', params: { slug: member.slug } }"
              variant="accent"
              block
              icon="send"
            >
              {{ contactLabel }}
            </AppButton>
            <AppButton v-if="member.cv_url" :href="member.cv_url" block>Unduh CV</AppButton
            ><AppButton :to="{ name: 'team' }" variant="ghost" block icon="arrowL">
              Kembali ke tim
            </AppButton>
          </div>

          <p class="note">Biasanya membalas dalam 1 hari kerja</p>
        </aside>
      </div>
    </template>
  </section>
</template>

<style scoped>
.sk-left {
  display: grid;
  gap: var(--space-4);
  padding-top: 40px;
}

.sk-pic {
  aspect-ratio: 4 / 5;
  border-radius: 26px;
}

.nf {
  padding-block: var(--space-8);
  text-align: center;
  display: grid;
  justify-items: center;
  gap: var(--space-3);
}

.nf-code {
  font-size: clamp(64px, 12vw, 140px);
  font-weight: var(--weight-black);
  letter-spacing: -0.06em;
  line-height: 0.9;
}

.nf-code span:nth-child(2) {
  color: var(--color-muted);
}

.nf h1 {
  font-size: clamp(28px, 4vw, 44px);
  font-weight: var(--weight-black);
}

.nf-text {
  color: var(--color-muted);
  font-size: var(--text-md);
  max-width: 40ch;
  margin-bottom: var(--space-2);
}

.prof {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: clamp(28px, 5vw, 80px);
  align-items: start;
  margin-top: 10px;
}

.pname {
  font-size: clamp(60px, 10vw, 156px);
  font-weight: var(--weight-black);
  letter-spacing: -0.06em;
  line-height: 0.84;
  margin-top: 22px;
}

.pname .thin {
  display: block;
}

.prole {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 18px;
  align-items: center;
  margin-top: var(--space-5);
  font-weight: 700;
  font-size: var(--text-md);
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 11px;
  border-radius: var(--radius-pill);
  font-size: var(--text-xs);
  font-weight: 700;
  background: var(--color-surface-2);
  color: var(--color-ink);
  white-space: nowrap;
  flex: none;
}

.chip.sage {
  background: var(--color-accent-sage);
  color: var(--color-on-accent);
}

.chip.lime {
  background: var(--color-accent-lime);
  color: var(--color-on-accent);
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-status-on);
  flex: none;
  display: inline-block;
}

.dot.off {
  background: var(--color-status-off);
}

.dot.pulse {
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 var(--color-status-pulse);
  }
  70% {
    box-shadow: 0 0 0 9px var(--color-status-pulse-end);
  }
  100% {
    box-shadow: 0 0 0 0 var(--color-status-pulse-end);
  }
}

.pbio {
  font-size: clamp(22px, 2.4vw, 32px);
  line-height: 1.2;
  letter-spacing: -0.02em;
  font-weight: var(--weight-semibold);
  margin-top: 28px;
  max-width: 28ch;
}

.spec {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin-top: 36px;
  border-top: 1.5px solid var(--color-ink);
}

.spec > div {
  padding: 14px 14px 14px 0;
}

.spec > div + div {
  padding-left: 14px;
  border-left: 1px solid var(--color-line-strong);
}

.spec small {
  display: block;
  font-weight: var(--weight-semibold);
  color: var(--color-muted);
  font-size: 13.5px;
}

.spec b {
  display: block;
  font-weight: 700;
  font-size: var(--text-base);
  margin-top: 2px;
  overflow-wrap: anywhere;
}

.spec b.mail {
  word-break: break-all;
  font-size: 15px;
}

.tabs {
  display: flex;
  gap: 28px;
  margin-top: var(--space-7);
  border-bottom: 1.5px solid var(--color-line-strong);
  position: relative;
}

.tabs button {
  background: none;
  border: 0;
  padding: 12px 0;
  font-weight: var(--weight-bold);
  font-size: clamp(18px, 1.8vw, 22px);
  letter-spacing: -0.02em;
  color: var(--color-muted);
  cursor: pointer;
  transition: color var(--duration-fast);
}

.tabs button.on {
  color: var(--color-ink);
}

.tabs .thumb {
  position: absolute;
  bottom: -1.5px;
  height: 4px;
  border-radius: 4px;
  background: var(--color-ink);
  transition:
    left 0.45s var(--ease-out),
    width 0.45s var(--ease-out);
}

.tabs sup {
  font-size: 12px;
  margin-left: 2px;
}

.tabpane {
  padding-top: 28px;
}

.blk h2 {
  font-size: var(--text-xl);
  font-weight: var(--weight-bold);
  margin-bottom: 14px;
}

.blk + .blk {
  margin-top: 40px;
}

.about {
  font-size: var(--text-md);
  line-height: 1.6;
  max-width: 60ch;
}

.meter {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr) 40px;
  gap: var(--space-4);
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid var(--color-line);
}

.meter b {
  font-weight: 700;
}

.meter .seg10 {
  display: grid;
  grid-template-columns: repeat(10, minmax(0, 1fr));
  gap: 4px;
}

.meter .seg10 i {
  height: 14px;
  border-radius: 3px;
  background: var(--color-surface-2);
}

.meter .seg10 i.on {
  background: var(--color-ink);
  animation: pop 0.5s var(--ease-spring) both;
}

@keyframes pop {
  from {
    transform: scaleY(0);
  }
}

.meter span {
  font-weight: var(--weight-bold);
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.social-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.social-pill {
  display: grid;
  gap: 2px;
  padding: 10px 16px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-line-strong);
  background: var(--color-surface);
  text-decoration: none;
  transition:
    border-color var(--duration-fast),
    transform var(--duration-fast) var(--ease-spring);
}

.social-pill:hover {
  border-color: var(--color-ink);
  transform: translateY(-2px);
}

.social-pill small {
  font-size: 12px;
  color: var(--color-muted);
  font-weight: var(--weight-semibold);
}

.social-pill b {
  font-size: var(--text-sm);
  font-weight: 700;
}

.works.two {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 36px 20px;
  margin-top: var(--space-2);
}

.tl {
  display: grid;
}

.tl-i {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr);
  gap: 20px;
  padding: 20px 0;
  border-bottom: 1px solid var(--color-line-strong);
}

.tl-body {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: var(--space-3);
  align-items: start;
}

.tl-i .yr {
  font-weight: var(--weight-bold);
  white-space: nowrap;
}

.tl-i h3 {
  font-size: 22px;
  font-weight: var(--weight-bold);
}

.tl-i .org {
  color: var(--color-muted);
  font-weight: 700;
}

.exp-text {
  color: var(--color-muted);
  margin-top: 6px;
  line-height: inherit;
}

.pside {
  position: sticky;
  top: 96px;
  display: grid;
  gap: var(--space-3);
}

.pside .acts {
  display: grid;
  gap: var(--space-2);
}

.pside .pic {
  position: relative;
  border-radius: 26px;
  overflow: hidden;
  aspect-ratio: 4 / 5;
}

.pside .pic :deep(.av) {
  width: 100%;
  height: 100%;
  display: block;
}

.pside .pic .chip {
  position: absolute;
  left: var(--space-4);
  top: var(--space-4);
  background: var(--color-surface);
}

.pside .note {
  font-weight: var(--weight-semibold);
  color: var(--color-muted);
  font-size: 14.5px;
  text-align: center;
}

.pside .mini {
  display: none;
}

.m-acts {
  display: none;
}

.muted {
  color: var(--color-muted);
}

@media (max-width: 1200px) {
  .prof .spec {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .prof .spec > div:nth-child(3) {
    padding-left: 0;
    border-left: 0;
  }

  .prof .spec > div:nth-child(n + 3) {
    border-top: 1px solid var(--color-line-strong);
  }
}

@media (max-width: 960px) {
  .prof {
    grid-template-columns: 1fr;
  }

  .pside {
    position: static;
    order: -1;
    grid-template-columns: 120px minmax(0, 1fr);
    align-items: end;
  }

  .pside .pic {
    aspect-ratio: 5 / 6;
  }

  .pside .pic .chip,
  .pside .acts,
  .pside .note {
    display: none;
  }

  .pside .mini {
    display: grid;
    gap: 6px;
  }

  .mini-k {
    font-weight: 700;
    font-size: var(--text-sm);
  }

  .mini-r {
    font-weight: var(--weight-bold);
    font-size: var(--text-md);
    line-height: 1.2;
  }

  .mini-c {
    font-weight: var(--weight-semibold);
  }

  .pname {
    font-size: clamp(54px, 15vw, 92px);
    margin-top: var(--space-4);
  }

  .m-acts {
    display: flex;
    gap: var(--space-2);
    margin-top: var(--space-5);
  }

  .m-acts {
    flex-wrap: wrap;
  }

  .m-acts :deep(.btn) {
    flex: 1 1 140px;
  }

  .tabs {
    gap: 20px;
    margin-top: 36px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .meter {
    grid-template-columns: 100px minmax(0, 1fr) 30px;
    gap: 10px;
  }

  .works.two {
    grid-template-columns: 1fr;
  }

  .tl-i {
    grid-template-columns: 1fr;
    gap: 4px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tabs .thumb,
  .social-pill {
    transition: none;
  }

  .dot.pulse,
  .meter .seg10 i.on {
    animation: none;
  }
}
</style>
