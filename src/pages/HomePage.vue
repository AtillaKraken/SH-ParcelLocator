<!-- src/pages/HomePage.vue -->
<script setup lang="ts">
import ParcelMap from '@/components/ParcelMap.vue'
</script>

<template>
  <div class="container-fluid py-3">
    <p class="text-body-secondary">
      Search for a parcel identifier or select a parcel on the map, after zooming in.
    </p>

    <ParcelMap />
  </div>
</template>
