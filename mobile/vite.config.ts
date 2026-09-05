import { defineConfig } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'

export default defineConfig({
  plugins: [uni()],
  server: {
    port: 8080,
  },
  css: {
    preprocessorOptions: {
      scss: {
        // 使用 Sass 现代 API，消除 Dart Sass 2.0 即将移除的 legacy-js-api 弃用警告
        api: 'modern-compiler',
      },
    },
  },
})