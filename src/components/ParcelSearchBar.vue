<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'


interface PhotonProperties {
  name?: string
  housenumber?: string
  street?: string
  postcode?: string
  city?: string
  district?: string
  county?: string
  state?: string
  countrycode?: string
}

interface PhotonFeature {
  geometry: {
    coordinates: [number, number]
  }
  properties: PhotonProperties
}

interface AddressSuggestion {
  label: string
  lon: number
  lat: number
}

const props = defineProps<{
  isSearching: boolean
  status: string
}>()

const query = defineModel<string>({ required: true })
const mode = defineModel<'identifier' | 'address'>('mode', { required: true })

const emit = defineEmits<{
  search: []
  selectAddress: [suggestion: AddressSuggestion]
}>()

let timer: ReturnType<typeof setTimeout> | undefined
let controller: AbortController | undefined

const suggestions = ref<AddressSuggestion[]>([])
const suggestionStatus = ref('')

function formatAddress(properties: PhotonProperties): string {
  const street = [properties.housenumber, properties.street].filter(Boolean).join(' ')
  const locality = [properties.postcode, properties.city].filter(Boolean).join(' ')

  return [street, locality, properties.district, properties.county, properties.name]
    .filter((part, index, parts) => part && parts.indexOf(part) === index)
    .join(', ')
}

watch([query, mode], ([value, currentMode]) => {
  clearTimeout(timer)
  controller?.abort()
  suggestions.value = []
  suggestionStatus.value = ''

  const term = value.trim()
  if (currentMode !== 'address' || term.length < 3) return

  timer = setTimeout(() => {
    void loadSuggestions(term)
  }, 300)
})

async function loadSuggestions(term: string) {
  const requestController = new AbortController()
  controller = requestController

  const params = new URLSearchParams({
    q: term,
    lang: 'de',
    limit: '8',
    bbox: '7.8,53.3,11.3,55.2',
  })

  try {
    const response = await fetch(`https://photon.komoot.io/api/?${params}`, {
      signal: requestController.signal,
    })

    if (!response.ok) {
      throw new Error(`Photon req failed: HTTP ${response.status}`)
    }

    const result: { features: PhotonFeature[] } = await response.json()

    if (requestController.signal.aborted) return

    suggestions.value = result.features
      .filter((feature) => {
        const state = feature.properties.state
          ?.trim()
          .toLocaleLowerCase('de-DE')
          .replace(/[–—]/g, '-')
          .replace(/\s+/g, '')

        return (
          feature.properties.countrycode?.toLowerCase() === 'de' && state === 'schleswig-holstein'
        )
      })
      .map((feature) => ({
        label: formatAddress(feature.properties),
        lon: feature.geometry.coordinates[0],
        lat: feature.geometry.coordinates[1],
      }))
      .filter((suggestion) => suggestion.label)
  } catch (error) {
    if (!requestController.signal.aborted) {
      suggestionStatus.value =
        error instanceof Error ? error.message : 'Address suggestions couldnt load'
    }
  }
}

function chooseSuggestion(suggestion: AddressSuggestion) {
  suggestions.value = []
  emit('selectAddress', suggestion)
}

onBeforeUnmount(() => {
  clearTimeout(timer)
  controller?.abort()
})
</script>

<template>
  <form role="search" @submit.prevent="emit('search')">
    <div class="input-group">
      <select v-model="mode" class="form-select mb-2" aria-label="Search mode selection">
        <option value="identifier">Parcel Identifier</option>
        <option value="address">Address</option>
      </select>

      <div class="position-relative">
        <div class="input-group">
          <input
            v-model="query"
            class="form-control"
            type="text"
            :aria-label="mode === 'identifier' ? 'Parcel Identifier' : 'Address'"
            :placeholder="mode === 'identifier' ? 'Full Parcel Identifier...' : 'Full Address...'"
          />
          <button class="btn btn-primary" type="submit" :disabled="props.isSearching">
            {{ props.isSearching ? 'Searching …' : 'Search' }}
          </button>
        </div>
      </div>

      <ul
        v-if="suggestions.length"
        class="list-group suggestion-list"
        role="listbox"
        aria-label="automatic address suggestions"
      >
        <li v-for="suggestion in suggestions" :key="`${suggestion.lon},${suggestion.lat}`">
          <button
            class="list-group-item list-group-item-action w-100 text-start"
            type="button"
            role="option"
            @click="chooseSuggestion(suggestion)"
          >
            {{ suggestion.label }}
          </button>
        </li>
      </ul>
    </div>

    <div v-if="suggestionStatus" class="form-text text-danger" role="status">
      {{ suggestionStatus }}
    </div>
    <div v-if="props.status" class="form-text" role="status">
      {{ props.status }}
    </div>
    <small v-if="mode === 'address'" class="form-text">
      Geocoding: Photon ©
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
        OpenStreetMap contributors
      </a>
    </small>
  </form>
</template>

<style scoped>
.suggestion-list {
  position: absolute;
  z-index: 10;
  top: 100%;
  width: 100%;
  max-height: 18rem;
  overflow-y: auto;
}
</style>
