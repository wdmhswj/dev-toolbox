import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2020',
  },
  server: {
    proxy: {
      '/api/dict/en': {
        target: 'https://api.dictionaryapi.dev',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/dict\/en/, '/api/v2/entries/en'),
      },
      '/api/dict/zh': {
        target: 'https://dict.youdao.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/dict\/zh/, '/suggest'),
        headers: {
          Origin: '',
          Referer: '',
          'User-Agent': 'Mozilla/5.0',
        },
      },
      '/api/dict/voice': {
        target: 'https://dict.youdao.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/dict\/voice/, '/dictvoice'),
        headers: {
          Origin: '',
          Referer: '',
          'User-Agent': 'Mozilla/5.0',
        },
      },
      '/api/translate': {
        target: 'https://api.mymemory.translated.net',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/translate/, '/get'),
      },
    },
  },
})
