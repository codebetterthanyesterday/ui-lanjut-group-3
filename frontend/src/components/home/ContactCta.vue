<script setup>
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
</script>

<template>
  <RouterLink :to="{ name: 'contact' }" class="cta">
    <span class="ball"></span>
    <span class="k">Punya ide yang mau diwujudkan?</span>
    <h2>Ayo<br /><span class="thin">ngobrol.</span></h2>
    <div class="row">
      <p>Ceritakan kebutuhanmu dalam satu kalimat. Kami balas dalam 1 sampai 2 hari kerja.</p>
      <span class="btn-look">Mulai menulis<AppIcon class="arr" name="arrowR" :size="18" /></span>
    </div>
  </RouterLink>
</template>

<style scoped>
.cta {
  background: var(--palette-dark);
  color: var(--palette-paper);
  border-radius: clamp(24px, 4vw, 44px);
  padding: clamp(28px, 6vw, 80px);
  position: relative;
  overflow: hidden;
  display: block;
  text-decoration: none;
}

.k {
  font-weight: var(--weight-semibold);
  color: var(--color-rail-muted);
  font-size: var(--text-base);
}

h2 {
  font-size: clamp(52px, 10vw, 160px);
  font-weight: var(--weight-black);
  letter-spacing: -0.06em;
  line-height: 0.86;
  margin-top: 18px;
  position: relative;
  z-index: 1;
}

.thin {
  font-weight: var(--weight-thin);
  color: var(--palette-lime);
}

.row {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 20px;
  flex-wrap: wrap;
  margin-top: 32px;
  position: relative;
  z-index: 1;
}

.row p {
  color: var(--color-cta-text);
  max-width: 36ch;
  font-size: 17px;
}

/* Tampilan tombol accent (bukan <button> karena seluruh kartu sudah berupa tautan) */
.btn-look {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 52px;
  padding: 0 24px;
  border-radius: var(--radius-pill);
  background: var(--palette-lime);
  color: var(--palette-dark);
  font-weight: 700;
}

.btn-look .arr {
  transition: transform 0.35s var(--ease-out);
}

.cta:hover .btn-look .arr {
  transform: translateX(4px);
}

.ball {
  position: absolute;
  right: -8%;
  top: -30%;
  width: min(60vw, 640px);
  aspect-ratio: 1;
  border-radius: 50%;
  background: radial-gradient(
    circle at 35% 35%,
    var(--palette-lime),
    var(--palette-sage) 55%,
    transparent 56%
  );
  opacity: 0.18;
  transition: transform 1.2s var(--ease-out);
}

.cta:hover .ball {
  transform: translate(-40px, 30px) scale(1.06);
}
</style>
