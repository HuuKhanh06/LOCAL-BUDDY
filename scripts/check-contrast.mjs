import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const css = fs.readFileSync(fileURLToPath(new URL('../localbuddy-web/src/styles/tokens.css', import.meta.url)), 'utf8');
const tokens = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[\da-f]{6});/gi)].map(m => [m[1], m[2]]));
const luminance = hex => {
  const channels = hex.slice(1).match(/../g).map(value => {
    const normalized = parseInt(value, 16) / 255;
    return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
};
const pairs = [
  ['ink', 'bg'], ['ink', 'surface'], ['muted', 'bg'], ['muted', 'surface'],
  ['primary-dark', 'bg'], ['primary-dark', 'surface-soft'], ['heading', 'surface-soft'],
  ['surface', 'primary-dark'], ['surface', 'accent'], ['surface', 'accent-hover'],
  ['success', 'success-bg'], ['warning', 'warning-bg'], ['danger', 'danger-bg'],
  ['surface', 'danger'], ['primary', 'hero-bg', 3], ['hero-text', 'hero-bg'],
  ['surface', 'footer-bg'], ['footer-text', 'footer-bg'], ['footer-muted', 'footer-bg'],
];
let failed = false;
for (const [foreground, background, minimum = 4.5] of pairs) {
  const values = [luminance(tokens[foreground]), luminance(tokens[background])].sort((a, b) => b - a);
  const ratio = (values[0] + 0.05) / (values[1] + 0.05);
  const passed = ratio >= minimum;
  console.log(`${passed ? 'ĐẠT' : 'LỖI'} ${foreground}/${background}: ${ratio.toFixed(2)}:1 (yêu cầu ${minimum}:1)`);
  if (!passed) failed = true;
}
process.exitCode = failed ? 1 : 0;
