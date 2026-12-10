<script setup lang="ts">
defineProps<{
  title?: string
  subtitle?: string
  noPadding?: boolean
}>()
</script>

<template>
  <section
    class="tech-card relative flex flex-col overflow-hidden rounded-xl border border-cockpit-border text-[#F8FAFC]"
  >
    <!-- 1px Top Gradient Glowing Edge -->
    <div
      class="pointer-events-none absolute inset-x-0 top-0 h-[1px]"
      style="background: linear-gradient(90deg, transparent 0%, #38bdf8 50%, transparent 100%)"
      aria-hidden="true"
    />

    <!-- Four 8px L-shaped HUD Corner Brackets -->
    <span class="pointer-events-none absolute left-0 top-0 h-2 w-2 border-l-2 border-t-2 border-brand-indicator" />
    <span class="pointer-events-none absolute right-0 top-0 h-2 w-2 border-r-2 border-t-2 border-brand-indicator" />
    <span class="pointer-events-none absolute bottom-0 left-0 h-2 w-2 border-b-2 border-l-2 border-brand-indicator" />
    <span class="pointer-events-none absolute bottom-0 right-0 h-2 w-2 border-b-2 border-r-2 border-brand-indicator" />

    <!-- Optional Header -->
    <header
      v-if="title || $slots.extra"
      class="flex shrink-0 items-center justify-between gap-3 border-b border-cockpit-border/75 px-4 py-3"
    >
      <div class="flex min-w-0 items-center gap-2.5">
        <span class="h-[14px] w-[3px] shrink-0 rounded-full bg-brand-indicator shadow-[0_0_8px_#38BDF8]" />
        <h3 class="truncate text-[15px] font-semibold tracking-wide text-[#F8FAFC]">
          {{ title }}
        </h3>
        <span v-if="subtitle" class="hidden truncate text-[13px] text-[#CBD5E1]/80 sm:inline">
          {{ subtitle }}
        </span>
      </div>
      <div v-if="$slots.extra" class="flex shrink-0 items-center gap-2">
        <slot name="extra" />
      </div>
    </header>

    <!-- Body -->
    <div class="flex-1" :class="noPadding ? '' : 'p-4'">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.tech-card {
  background: linear-gradient(180deg, rgba(20, 33, 61, 0.85) 0%, rgba(11, 19, 36, 0.92) 100%);
  backdrop-filter: blur(8px);
  box-shadow: 0 8px 28px rgba(3, 8, 20, 0.45);
}
</style>
