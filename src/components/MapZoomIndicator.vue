<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  zoom: number
  parcelZoom: number
}>()

const parcelZoomReached = computed(() => props.zoom > props.parcelZoom)
const progress = computed(() => Math.min(100, Math.max(0, (props.zoom / props.parcelZoom) * 100)))
</script>

<template>
  <div class="zoom-indicator card shadow">
    <div class="card-body p-2">
      <div class="d-flex justify-content-between gap-3 small">
        <strong>Map zoom</strong>
        <span>~{{ zoom.toFixed(2) }}</span>
      </div>

      <div
        class="progress my-1"
        role="progressbar"
        aria-label="Zoom progress towards parcel visibility"
        :aria-valuenow="Math.min(zoom, parcelZoom)"
        aria-valuemin="0"
        :aria-valuemax="parcelZoom"
      >
        <div
          class="progress-bar"
          :class="parcelZoomReached ? 'bg-success' : 'bg-primary'"
          :style="{ width: `${progress}%` }"
        />
      </div>

      <div class="small">
        {{
          parcelZoomReached
            ? 'Parcel layer enabled'
            : `Zoom past ${parcelZoom} to render parcels`
        }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.zoom-indicator {
  position: absolute;
  z-index: 2;
  bottom: 0.75rem;
  left: 0.75rem;
  width: min(15rem, calc(100% - 1.5rem));
  pointer-events: none;
}
</style>
