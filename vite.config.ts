import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile()],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 10000,
    rollupOptions: {
      // "use no memo" is a React Compiler opt-out marker in @xyflow/react's runtime; dropping it is harmless.
      onLog(level, log, handler) {
        if (log.code === 'MODULE_LEVEL_DIRECTIVE' && log.id?.includes('react-compiler-runtime')) return
        handler(level, log)
      },
    },
  },
  test: { environment: 'node' },
})
