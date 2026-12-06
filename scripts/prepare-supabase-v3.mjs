import { cp, mkdir, mkdtemp, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

const source = new URL('../supabase/', import.meta.url);
const workspace = await mkdtemp(join(tmpdir(), 'localbuddy-v3-'));
const project = join(workspace, 'supabase');
const migrationDir = join(project, 'migrations');
await mkdir(migrationDir, { recursive: true });

const migrations = new URL('migrations_v3/', source);
const files = (await readdir(migrations)).filter(file => /^\d{14}_[a-z0-9_]+\.sql$/.test(file));
if (files.length === 0) throw new Error('No v3 migration files found');
await Promise.all(files.map(file => cp(new URL(file, migrations), join(migrationDir, file))));

await cp(new URL('templates/', source), join(project, 'templates'), { recursive: true });
for (const name of ['kyc-file-link', 'cron-expire-bookings', 'password-login']) {
  const destination = join(project, 'functions', name);
  await mkdir(destination, { recursive: true });
  await cp(new URL(`functions/${name}/index.ts`, source), join(destination, 'index.ts'));
}

await writeFile(join(project, 'config.toml'), `project_id = "${basename(workspace)}"

[db]
major_version = 15

[db.seed]
enabled = false

[auth]
site_url = "http://localhost:5173"
additional_redirect_urls = ["http://localhost:5173/**", "http://localhost:5174/**"]

[auth.email]
enable_confirmations = true

[auth.email.template.confirmation]
subject = "LocalBuddy | Xác nhận email / Verify email"
content_path = "./supabase/templates/confirmation.html"

[auth.email.template.recovery]
subject = "LocalBuddy | Đặt lại mật khẩu / Reset password"
content_path = "./supabase/templates/recovery.html"

[functions.password-login]
verify_jwt = false
`);

console.info(workspace);
