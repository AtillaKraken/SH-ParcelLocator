<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import ChangeThemeButton from './ChangeThemeButton.vue'
import { useUserSettingsStore } from '@/stores/userSettings'

const userSettings = useUserSettingsStore()

const route = useRoute()
const menuOpen = ref(false)
const menuButton = ref<HTMLButtonElement | null>(null)

watch(
  () => route.fullPath,
  () => {
    menuOpen.value = false
  },
)

function closeMenuWithEscape() {
  if (!menuOpen.value) return

  menuOpen.value = false
  menuButton.value?.focus()
}
</script>

<template>
  <header class="border-bottom">
    <nav
      class="navbar navbar-expand-md bg-body"
      aria-label="Main navigation bar"
      @keydown.esc="closeMenuWithEscape"
    >
      <div class="container-fluid">
        <RouterLink class="navbar-brand fw-semibold" to="/"> SH-ParcelLocator </RouterLink>

        <button
          ref="menuButton"
          class="navbar-toggler"
          type="button"
          aria-controls="main-navigation"
          :aria-expanded="menuOpen"
          :aria-label="menuOpen ? 'close menu' : 'open menu'"
          @click="menuOpen = !menuOpen"
        >
          <span class="navbar-toggler-icon" aria-hidden="true" />
        </button>

        <div id="main-navigation" class="collapse navbar-collapse" :class="{ show: menuOpen }">
          <ul class="navbar-nav me-auto">
            <li class="nav-item">
              <RouterLink class="nav-link" active-class="active" to="/" exact> Map </RouterLink>
            </li>
            <li class="nav-item">
              <RouterLink class="nav-link" active-class="active" to="/help"> Help </RouterLink>
            </li>
          </ul>

          <div class="d-flex flex-wrap gap-2 py-2 py-md-0">
            <ChangeThemeButton />

            <button
              type="button"
              class="btn btn-outline-secondary"
              :aria-pressed="userSettings.highContrast"
              @click="userSettings.toggleHighContrast()"
            >
              High contrast: {{ userSettings.highContrast ? 'on' : 'off' }}
            </button>
          </div>
        </div>
      </div>
    </nav>
  </header>
</template>
