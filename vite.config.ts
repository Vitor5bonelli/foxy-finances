import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/foxy-finances/',
  plugins: [
    preact(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: 'Foxy Finances',
        short_name: 'Foxy',
        id: '/foxy-finances/',
        description: 'Finanças pessoais offline: contas, cartões, metas e relatórios, tudo no seu celular.',
        lang: 'pt-BR',
        orientation: 'portrait',
        categories: ['finance'],
        display: 'standalone',
        start_url: '/foxy-finances/',
        scope: '/foxy-finances/',
        background_color: '#16130f',
        theme_color: '#16130f',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}'],
      },
    }),
  ],
  test: {
    environment: 'happy-dom',
    setupFiles: ['./src/test/setup.ts'],
  },
});
