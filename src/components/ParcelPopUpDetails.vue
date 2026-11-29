<script setup lang="ts">
defineProps<{
  properties: Record<string, unknown>
}>()

const emit = defineEmits<{
  close: []
}>()
</script>

<template>
  <div class="parcel-popup card shadow" role="region" aria-label="Parcel details">
    <div class="card-header d-flex align-items-center justify-content-between">
      <h3 class="h6 mb-0">Parcel Details</h3>
      <button
        type="button"
        class="btn-close"
        aria-label="Close detail view"
        @click="emit('close')"
      />
    </div>

    <div class="card-body parcel-popup-body" tabindex="0">
      <dl class="mb-0">
        <template v-for="(val, key) in properties" :key="key">
          <dt>{{ key }}</dt>
          <dd>{{ String(val) }}</dd>
        </template>
      </dl>
    </div>
  </div>
</template>

<style scoped>
.parcel-popup {
  width: min(320px, 70vw);
}

.parcel-popup-body {
  max-height: min(300px, 35vh);
  overflow-y: auto;
  overflow-wrap: anywhere;
}
</style>
