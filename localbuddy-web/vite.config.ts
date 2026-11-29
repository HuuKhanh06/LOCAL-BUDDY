import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { localizeUi } from './build/localize-ui.mjs'

const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1]

// https://vite.dev/config/
export default defineConfig({
  base: repoName ? `/${repoName}/` : '/',
  plugins: [localizeUi(), react()],
})
