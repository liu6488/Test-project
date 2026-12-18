import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// PRD 10.1 / 18.5：GitHub Pages 子路径部署需要正确的 base。
// 使用相对路径 './'，这样无论部署在域名根路径还是 /theme-assessment/ 子路径，
// JS/CSS/JSON 都能正确加载，避免 404（PRD 18.5 风险点 3）。
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
})
