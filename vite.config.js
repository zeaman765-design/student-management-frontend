import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

const MISSING_API_BASE_URL_MESSAGE =
  'VITE_API_BASE_URL is required for production builds. ' +
  'Set it to the deployed API origin before running "npm run build" ' +
  '(for example: https://api.example.com). ' +
  'Development continues to use the localhost fallback.'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  if (command === 'build') {
    const envDir = fileURLToPath(new URL('.', import.meta.url))
    const env = loadEnv(mode, envDir, 'VITE_')

    if (!env.VITE_API_BASE_URL?.trim()) {
      throw new Error(MISSING_API_BASE_URL_MESSAGE)
    }
  }

  return {
    plugins: [react()],
  }
})
