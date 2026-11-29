import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const targets = ['localbuddy-web/src', 'localbuddy-web/public', 'localbuddy-web/index.html', 'supabase', 'localbuddy-web/supabase', 'docs'];
const pictograph = /\p{Extended_Pictographic}|\uFE0F|\u200D|[\u2713\u2717\u2714\u2716\u2605\u2606\u2726\u2764\u25CF\u25B6\u25C0]/gu;
const allowed = new Set(['©', '®', '™']);
const textExtensions = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.css', '.html', '.svg', '.json', '.sql', '.md', '.txt', '.toml']);
let files = 0;
let violations = 0;
function scan(filename) {
  if (!fs.existsSync(filename)) return;
  if (fs.statSync(filename).isDirectory()) {
    for (const name of fs.readdirSync(filename).sort()) scan(path.join(filename, name));
    return;
  }
  if (!textExtensions.has(path.extname(filename))) return;
  files++;
  fs.readFileSync(filename, 'utf8').split(/\r?\n/).forEach((line, index) => {
    for (const match of line.matchAll(pictograph)) {
      if (allowed.has(match[0])) continue;
      violations++;
      console.error(`${path.relative(root, filename)}:${index + 1}: ${match[0]} (U+${match[0].codePointAt(0).toString(16).toUpperCase()})`);
    }
  });
}
targets.forEach(target => scan(path.join(root, target)));
console.log(`Đã quét ${files} tệp; ${violations} ký tự cần xử lý.`);
process.exitCode = violations ? 1 : 0;
