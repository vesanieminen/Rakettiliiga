import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1100 },
  plugins: [
    {
      name: 'asset-notices',
      generateBundle() {
        const source = [
          'ASSETS.md',
          'node_modules/@fontsource/barlow/LICENSE',
          'node_modules/@fontsource/barlow-condensed/LICENSE',
        ]
          .map((file) => readFileSync(file, 'utf-8'))
          .join('\n\n')
        this.emitFile({ type: 'asset', fileName: 'notices.txt', source })
      },
    },
  ],
})
