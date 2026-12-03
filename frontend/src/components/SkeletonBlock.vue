<template>
  <!-- Balok abu-abu berkilau sebagai pengganti konten yang sedang dimuat -->
  <div class="sk" aria-hidden="true"></div>
</template>

<style scoped>
.sk {
  background: linear-gradient(
    90deg,
    var(--color-surface-2) 0%,
    color-mix(in srgb, var(--color-surface-2) 35%, var(--color-bg)) 50%,
    var(--color-surface-2) 100%
  );
  background-size: 200% 100%;
  animation: shimmer 1.3s infinite linear;
  border-radius: 10px;
}

@keyframes shimmer {
  from {
    background-position: 200% 0;
  }

  to {
    background-position: -200% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .sk {
    animation: none;
  }
}
</style>
