import { defineConfig } from 'vitest/config'

// PRD 6.8 稳定性测试：核心逻辑用纯函数 + Vitest 验证。
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    reporters: ['verbose'],
  },
})
