<script setup lang="ts">
import { useUserSettingsStore } from '@/stores/userSettings'
const userSettingsStore = useUserSettingsStore()
</script>

<template>
  <BButton
    :variant="userSettingsStore.isDarkMode ? 'outline-light' : 'outline-dark'"
    :aria-label="userSettingsStore.isDarkMode ? 'activate Light mode' : 'activate Dark mode'"
    @click="userSettingsStore.toggleTheme()"
  >
    {{ userSettingsStore.isDarkMode ? '🌝️ Light Mode' : '🌚 Dark Mode' }}
  </BButton>
</template>
