<script setup lang="ts">
defineProps<{
  isSearching: boolean
  status: string
}>()

const query = defineModel<string>({ required: true })
const mode = defineModel<'identifier' | 'address'>('mode', { required: true })

const emit = defineEmits<{
  search: []
}>()
</script>

<template>
  <form class="mb-2" role="search" @submit.prevent="emit('search')">
    <div class="input-group">
      <select v-model="mode" class="form-select mb-2" aria-label="Search mode selection">
        <option value="identifier">Parcel Identifier</option>
        <option value="address">Address</option>
      </select>
      <input
        v-model="query"
        class="form-control"
        type="text"
        :aria-label="mode === 'identifier' ? 'Parcel Identifier' : 'Address'"
        :placeholder="mode === 'identifier' ? 'Full Parcel Identifier...' : 'Full Address...'"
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
