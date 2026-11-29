import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import Components from 'unplugin-vue-components/vite'
import { BootstrapVueNextResolver } from 'bootstrap-vue-next/resolvers'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
    Components({
      resolvers: [BootstrapVueNextResolver()],
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    proxy: {
      '/bkg-wfs': {
        target: 'https://sgx.geodatenzentrum.de',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/bkg-wfs/, ''),
      },
      '/gdi-sh-alkis': {
        target: 'https://dienste.gdi-sh.de',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/gdi-sh-alkis/, ''),
      },
    },
  },
})
