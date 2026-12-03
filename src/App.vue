<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import HeaderNavbar from '@/components/common/HeaderNavbar.vue'
import FooterBar from '@/components/common/FooterBar.vue'

const route = useRoute()
const mainContent = ref<HTMLElement | null>(null)

watch(
  () => route.fullPath,
  async () => {
    await nextTick()
    mainContent.value?.focus()
  },
)
</script>

<template>
  <div class="d-flex flex-column min-vh-100">
    <HeaderNavbar />

    <main id="main-content" ref="mainContent" class="flex-grow-1" tabindex="-1">
      <RouterView />
    </main>

    <FooterBar />
  </div>
</template>
