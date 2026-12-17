import { defineConfig } from 'vite'
const proxy = {
  '/stdb': {
    target: 'http://127.0.0.1:3137',
    ws: true,
    rewrite: (path: string) => path.replace(/^\/stdb/, ''),
  },
}
export default defineConfig({
  base: './',
  build: { license: { fileName: 'credits.md' } },
  server: { proxy },
  preview: { proxy },
})
