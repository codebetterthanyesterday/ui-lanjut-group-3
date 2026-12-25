<script setup>
import { useId } from 'vue'

/**
 * Simbol 3's Studio. Warna terang/gelap dari token --logo-* sehingga ikut tema,
 * termasuk di iframe pratinjau CMS. Ukuran diatur lewat --logo-size di pemakainya.
 */
// Id gradien unik per instance: simbol bisa tampil di header dan footer sekaligus.
const uid = useId()
</script>

<template>
  <svg class="logo-mark" viewBox="27 15 920 1110" aria-hidden="true">
    <defs>
      <linearGradient
        :id="`${uid}-blue`"
        gradientUnits="userSpaceOnUse"
        x1="57"
        y1="420"
        x2="700"
        y2="110"
      >
        <stop offset="0" class="blue-a" />
        <stop offset="0.6" class="blue-b" />
        <stop offset="1" class="blue-a" />
      </linearGradient>
      <linearGradient
        :id="`${uid}-back`"
        gradientUnits="userSpaceOnUse"
        x1="600"
        y1="270"
        x2="730"
        y2="500"
      >
        <stop offset="0" class="back-a" />
        <stop offset="0.85" class="back-b" />
      </linearGradient>
      <linearGradient
        :id="`${uid}-front`"
        gradientUnits="userSpaceOnUse"
        x1="425"
        y1="470"
        x2="850"
        y2="670"
      >
        <stop offset="0" class="front-a" />
        <stop offset="1" class="front-b" />
      </linearGradient>
      <linearGradient
        :id="`${uid}-fold`"
        gradientUnits="userSpaceOnUse"
        x1="780"
        y1="640"
        x2="900"
        y2="850"
      >
        <stop offset="0" class="fold-a" />
        <stop offset="1" class="fold-b" />
      </linearGradient>
      <linearGradient
        :id="`${uid}-lime`"
        gradientUnits="userSpaceOnUse"
        x1="60"
        y1="900"
        x2="780"
        y2="800"
      >
        <stop offset="0" class="lime-a" />
        <stop offset="0.45" class="lime-b" />
        <stop offset="1" class="lime-c" />
      </linearGradient>
      <linearGradient
        :id="`${uid}-glass`"
        gradientUnits="userSpaceOnUse"
        x1="230"
        y1="560"
        x2="400"
        y2="380"
      >
        <stop offset="0" class="glass-a" />
        <stop offset="1" class="glass-b" />
      </linearGradient>
      <linearGradient
        :id="`${uid}-base`"
        gradientUnits="userSpaceOnUse"
        x1="250"
        y1="790"
        x2="540"
        y2="680"
      >
        <stop offset="0" class="base-a" />
        <stop offset="1" class="base-b" />
      </linearGradient>
    </defs>
    <path :fill="`url(#${uid}-glass)`" d="M115 480 425 350V628Z" />
    <path :fill="`url(#${uid}-base)`" d="M125 747 425 613 645 727 430 822Q395 834 355 824Z" />
    <path
      :fill="`url(#${uid}-back)`"
      d="M425 350 812 192 885 228Q930 252 930 300V378Q930 428 885 448L705 522 425 420Z"
    />
    <path
      :fill="`url(#${uid}-blue)`"
      d="M57 300Q57 256 97 235L465 46Q505 25 545 46L812 187V202L140 474Q108 487 82 467 57 447 57 410Z"
    />
    <path
      :fill="`url(#${uid}-lime)`"
      d="M43 835Q43 790 80 763 108 742 145 754L355 824Q395 836 430 822L640 725 912 857Q900 872 880 882L445 1102Q405 1121 365 1102L88 962Q43 938 43 890Z"
    />
    <path
      :fill="`url(#${uid}-front)`"
      d="M425 405 875 586Q930 609 930 665V815Q930 840 912 857L425 625Z"
    />
    <path :fill="`url(#${uid}-fold)`" d="M640 725 890 593Q930 616 930 665V815Q930 840 912 857Z" />
    <path
      class="edge"
      fill="none"
      stroke-width="6"
      stroke-linecap="round"
      d="M97 237 465 48Q505 27 545 48L812 189M145 755 355 825Q395 837 430 823L640 726M427 408 875 588"
    />
  </svg>
</template>

<style scoped>
.logo-mark {
  width: auto;
  height: var(--logo-size, 32px);
  aspect-ratio: 920 / 1110;
  flex: none;
  display: block;
}

.blue-a {
  stop-color: var(--logo-blue-a);
}

.blue-b {
  stop-color: var(--logo-blue-b);
}

.back-a {
  stop-color: var(--logo-back-a);
}

.back-b {
  stop-color: var(--logo-back-b);
}

.front-a {
  stop-color: var(--logo-front-a);
}

.front-b {
  stop-color: var(--logo-front-b);
}

.fold-a {
  stop-color: var(--logo-fold-a);
}

.fold-b {
  stop-color: var(--logo-fold-b);
}

.lime-a {
  stop-color: var(--logo-lime-a);
}

.lime-b {
  stop-color: var(--logo-lime-b);
}

.lime-c {
  stop-color: var(--logo-lime-c);
}

.glass-a {
  stop-color: var(--logo-glass-a);
}

.glass-b {
  stop-color: var(--logo-glass-b);
}

.base-a {
  stop-color: var(--logo-base-a);
}

.base-b {
  stop-color: var(--logo-base-b);
}

.edge {
  stroke: var(--logo-edge);
  stroke-opacity: 0.75;
}
</style>
