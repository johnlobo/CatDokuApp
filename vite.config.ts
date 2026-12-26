import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // rutas relativas: la app funciona en cualquier carpeta del servidor
  base: './',
  // El servidor de partidas: `npm run dev` en ../LoboPlay
  server: { proxy: { '/partidas': { target: 'ws://localhost:8787', ws: true } } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'CatDoku',
        short_name: 'CatDoku',
        description: 'Coloca un gato por fila, columna y región sin que se toquen.',
        lang: 'es',
        theme_color: '#450e41',
        background_color: '#3b0937',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,json,webmanifest}'],
        // Que la app no conteste con su página a quien pide estos ficheros
        navigateFallbackDenylist: [/\.apk$/, /\/\.well-known\//],
      },
    }),
  ],
})
