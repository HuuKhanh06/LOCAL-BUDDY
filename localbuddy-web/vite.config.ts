import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { localizeUi } from './build/localize-ui.mjs'

const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1]

function isBrowserKey(key: string) {
  if (key.startsWith('sb_publishable_')) return true;
  const parts = key.split('.');
  if (parts.length !== 3) return false;
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')).role === 'anon';
  } catch {
    return false;
  }
}

export default defineConfig(({ mode }) => {
  if (mode === 'v3') {
    const env = loadEnv(mode, process.cwd(), 'VITE_SUPABASE_V3_');
    const url = env.VITE_SUPABASE_V3_URL;
    if (!url || !URL.canParse(url)) throw new Error('V3 requires a valid Supabase test URL.');
    const endpoint = new URL(url);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname);
    if (
      (endpoint.protocol !== 'https:' && !(local && endpoint.protocol === 'http:')) ||
      endpoint.hostname === 'yeiqsxetbqfjnamxtsww.supabase.co' ||
      endpoint.username || endpoint.password
    ) throw new Error('V3 requires a local or separate Supabase test project.');
    if (!isBrowserKey(env.VITE_SUPABASE_V3_PUBLISHABLE_KEY ?? '')) {
      throw new Error('V3 requires a Supabase publishable or anon key.');
    }
  }
  return {
    base: repoName ? `/${repoName}/` : '/',
    plugins: [localizeUi(), react()],
  };
})
