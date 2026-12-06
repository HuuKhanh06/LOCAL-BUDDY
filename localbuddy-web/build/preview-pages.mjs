import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const web = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const vite = join(dirname(require.resolve('vite/package.json')), 'bin', 'vite.js');
const root = join(web, 'dist');
const preview = join(root, 'kiem-thu');
const shell = join(web, 'build', 'prepare-pages.mjs');
const base = '/LOCAL-BUDDY/';

function run(args, env) {
  execFileSync(process.execPath, args, { cwd: web, env: { ...process.env, ...env }, stdio: 'inherit' });
}

const catalogEnv = { VITE_PUBLIC_PREVIEW: '1', VITE_STAGING_PREVIEW: '0' };
const stagingEnv = { VITE_PUBLIC_PREVIEW: '0', VITE_STAGING_PREVIEW: '1' };
if (!process.env.VITE_SUPABASE_V3_URL || !process.env.VITE_SUPABASE_V3_PUBLISHABLE_KEY?.startsWith('sb_publishable_')) {
  throw new Error('Set the staging URL and its publishable key before building the Pages preview.');
}
run([vite, 'build', '--mode', 'production', '--base', base, '--outDir', root], catalogEnv);
run([vite, 'build', '--mode', 'v3', '--base', base + 'kiem-thu/', '--outDir', preview], stagingEnv);
run([shell, preview], stagingEnv);
run([shell, root, preview], catalogEnv);
