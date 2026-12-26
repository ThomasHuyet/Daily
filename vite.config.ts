/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Génère le manifest et le service worker : l'app devient installable
    // et fonctionne hors ligne une fois chargée.
    VitePWA({
      registerType: 'autoUpdate',
      // Les appels à la fonction serveur des news ne passent jamais par la page de secours hors ligne.
      // La police est mise en cache avec l'app : elle reste là hors ligne.
      workbox: { navigateFallbackDenylist: [/^\/api\//], globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'] },
      includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        // Pas d'« id » : le navigateur prend l'adresse de départ, « / ». La changer ferait une deuxième app installée.
        name: 'Picore',
        short_name: 'Picore',
        description: "Tes jeux du jour et tes news.",
        lang: 'fr',
        start_url: '/',
        display: 'standalone',
        background_color: '#d7e5dc',
        theme_color: '#d7e5dc',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.ts'],
  },
})
