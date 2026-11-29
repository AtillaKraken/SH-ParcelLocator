<script setup lang="ts">
defineProps<{
  isSearching: boolean
  status: string
}>()

const query = defineModel<string>({ required: true })

const emit = defineEmits<{
  search: []
}>()
</script>

<template>
  <form class="mb-2" role="search" @submit.prevent="emit('search')">
    <div class="input-group">
      <input
        v-model="query"
        class="form-control"
        type="text"
        aria-label="Parcel Identifier"
        placeholder="Full Parcel Identifier..."
      />
      <button class="btn btn-primary" type="submit" :disabled="isSearching">
        {{ isSearching ? 'Searching …' : 'Zoom in' }}
      </button>
    </div>

    <div v-if="status" class="form-text" role="status">
      {{ status }}
    </div>
  </form>
</template>
