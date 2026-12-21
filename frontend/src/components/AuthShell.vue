<script setup>
import ThemeToggle from '@/components/ThemeToggle.vue'
defineProps({ title: { type: String, required: true } })
</script>

<template>
  <main class="auth-shell">
    <div class="auth-layout">
      <header class="auth-top">
        <RouterLink to="/" class="brand" aria-label="3’s Studio, kembali ke beranda"
          >3’s Studio<span class="brand-dot">.</span></RouterLink
        >
        <ThemeToggle />
      </header>
      <section class="auth-intro" aria-label="3’s Studio">
        <div class="intro-copy">
          <p class="eyebrow">RUANG KERJA TIM</p>
          <p class="intro-title">Satu ruang.<br /><em>Semua karya.</em></p>
          <p class="intro-caption">Masuk untuk melanjutkan pekerjaan di Studio.</p>
        </div>
        <div class="intro-mark" aria-hidden="true"><span>3</span><span>’s</span></div>
      </section>
      <section class="auth-form-side" :aria-label="title">
        <slot />
      </section>
      <footer class="auth-footer"><span>3’s Studio</span><span>Portofolio tim</span></footer>
    </div>
  </main>
</template>

<style scoped>
.auth-shell {
  min-height: 100dvh;
  color: var(--color-ink);
  background:
    radial-gradient(circle at 10% 10%, var(--glass-blue), transparent 42%),
    radial-gradient(circle at 90% 80%, var(--glass-sage), transparent 45%), var(--color-bg);
}
.auth-layout {
  min-height: 100dvh;
  display: grid;
  grid-template-columns: minmax(0, 1.16fr) minmax(0, 0.84fr);
  grid-template-rows: auto minmax(0, 1fr) auto;
}
.auth-top,
.auth-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-5) clamp(24px, 4vw, 64px);
}
.auth-top {
  grid-column: 2;
  border-bottom: 1px solid var(--color-line);
}
.brand {
  color: var(--color-ink);
  font-size: var(--text-xl);
  font-weight: var(--weight-black);
  letter-spacing: -0.05em;
  text-decoration: none;
}
.brand-dot {
  color: var(--color-status-on);
}
.auth-intro {
  grid-column: 1;
  grid-row: 1 / -1;
  min-width: 0;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  padding: clamp(36px, 6vw, 100px);
  background: linear-gradient(
    145deg,
    var(--color-accent-blue),
    var(--color-accent-sage) 72%,
    var(--color-accent-lime)
  );
  color: var(--color-on-accent);
}
.intro-copy {
  position: relative;
  z-index: 1;
}
.eyebrow {
  font-size: var(--text-xs);
  font-weight: var(--weight-bold);
  letter-spacing: 0.18em;
  margin-bottom: var(--space-6);
}
.intro-title {
  font-size: clamp(68px, 8vw, 154px);
  line-height: 0.88;
  letter-spacing: -0.075em;
  font-weight: var(--weight-black);
}
.intro-title em {
  font-style: normal;
}
.intro-caption {
  font-size: clamp(18px, 2vw, 26px);
  max-width: 22ch;
  line-height: 1.25;
  font-weight: var(--weight-semibold);
  margin-top: var(--space-7);
}
.intro-mark {
  align-self: flex-end;
  display: flex;
  align-items: baseline;
  font-size: clamp(110px, 15vw, 260px);
  line-height: 0.8;
  letter-spacing: -0.1em;
  font-weight: var(--weight-black);
  opacity: 0.12;
  user-select: none;
}
.intro-mark span:last-child {
  font-size: 0.4em;
}
.auth-form-side {
  grid-column: 2;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: var(--space-5);
  padding: clamp(32px, 5vw, 92px);
  min-width: 0;
}
.auth-footer {
  grid-column: 2;
  border-top: 1px solid var(--color-line);
  color: var(--color-muted);
  font-size: var(--text-xs);
}
@media (max-width: 900px) {
  .auth-layout {
    grid-template-columns: 1fr;
    grid-template-rows: auto auto minmax(0, 1fr) auto;
  }
  .auth-top {
    grid-column: 1;
    grid-row: 1;
  }
  .auth-intro {
    grid-column: 1;
    grid-row: 2;
    min-height: 230px;
    padding: var(--space-6);
  }
  .auth-form-side {
    grid-column: 1;
    grid-row: 3;
    padding: var(--space-7) var(--space-6);
  }
  .auth-footer {
    grid-column: 1;
    grid-row: 4;
  }
  .intro-title {
    font-size: clamp(54px, 10vw, 92px);
  }
  .intro-caption {
    margin-top: var(--space-4);
  }
  .intro-mark {
    position: absolute;
    right: var(--space-6);
    bottom: var(--space-4);
    font-size: 130px;
  }
}
@media (max-width: 600px) {
  .auth-top,
  .auth-footer {
    padding: var(--space-4);
  }
  .auth-intro {
    min-height: 196px;
    padding: var(--space-5);
  }
  .eyebrow {
    margin-bottom: var(--space-4);
  }
  .intro-title {
    font-size: clamp(50px, 13vw, 74px);
  }
  .intro-caption {
    font-size: var(--text-base);
    max-width: 29ch;
  }
  .intro-mark {
    font-size: 100px;
  }
  .auth-form-side {
    padding: var(--space-6) var(--space-5);
  }
}
@supports not (backdrop-filter: blur(1px)) {
  .auth-form-side {
    background: var(--color-surface);
  }
}
</style>
