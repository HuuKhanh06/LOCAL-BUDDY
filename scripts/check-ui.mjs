import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rules = [
  ['Màu cứng ngoài token', /#[\da-f]{3,8}\b|\b(?:rgb|rgba|hsl|hsla)\(/i],
  ['Chữ px hoặc lớp chữ nhỏ cũ', /\btext-\[[\d.]+px\]|\btext-(?:xs|sm)\b|font-size:\s*[\d.]+px/],
  ['Bảng màu mặc định thay token', /\b(?:bg|text|border|from|via|to|ring|fill|stroke)-(?:cyan|teal|slate|gray|stone|zinc|neutral|pink|red|green|blue|emerald|rose|lime|sky|indigo|violet|purple|amber|orange|yellow|white|black)(?:-\d+)?\b/],
  ['Khung artboard cố định', /\b(?:w|h)-\[(?:1440|900|430|932)px\]/],
  ['Đưa SVG thành văn bản thông báo', /(?:title|content|message):\s*`[^`]*<\w+\s/],
];
let violations = 0;
let files = 0;
function walk(dir) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, item.name);
    if (item.isDirectory()) { walk(file); continue; }
    if (!/\.(tsx|ts|css|md|sql)$/.test(file) || file.endsWith('tokens.css')) continue;
    files++;
    const source = fs.readFileSync(file, 'utf8');
    for (const [name, pattern] of rules) {
      if (!file.includes(`${path.sep}src${path.sep}`) && name !== 'Màu cứng ngoài token') continue;
      source.split(/\r?\n/).forEach((line, index) => {
        if (!pattern.test(line)) return;
        console.error(`${path.relative(root, file)}:${index + 1}: ${name}`);
        violations++;
      });
    }
  }
}
['localbuddy-web/src', 'docs', 'supabase', 'localbuddy-web/supabase'].forEach(dir => walk(path.join(root, dir)));
console.log(`Kiểm tra giao diện: ${files} tệp, ${violations} vi phạm.`);
process.exitCode = violations ? 1 : 0;
