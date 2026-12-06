import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const dist = process.argv[2] ? pathToFileURL(resolve(process.argv[2]) + sep) : new URL('../dist/', import.meta.url);
const preview = process.env.VITE_STAGING_PREVIEW === '1';
const canonicalBase = new URL(preview ? 'https://huukhanh06.github.io/LOCAL-BUDDY/kiem-thu/' : 'https://huukhanh06.github.io/LOCAL-BUDDY/');
const source = await readFile(new URL('../src/routes/index.tsx', import.meta.url), 'utf8');
const html = await readFile(new URL('index.html', dist), 'utf8');
const paths = new Set([...source.matchAll(/<Route path="\/([a-z0-9/-]+)"/g)].map(match => match[1]));
if (!preview) paths.add('guides/u-guide-1');

const pages = {
  '': {
    title: 'LocalBuddy Đà Nẵng | Hướng dẫn viên bản địa theo giờ',
    description: 'Tìm hướng dẫn viên bản địa theo điểm đến và thời gian tại Đà Nẵng.',
  },
  guides: {
    title: 'Tìm hướng dẫn viên Đà Nẵng | LocalBuddy',
    description: 'Xem hồ sơ hướng dẫn viên, đơn giá theo giờ và các khung giờ còn trống.',
  },
  'guides/u-guide-1': {
    title: 'Hồ sơ minh họa | LocalBuddy Đà Nẵng',
    description: 'Xem ví dụ về hồ sơ, đơn giá và lịch trống của hướng dẫn viên trên LocalBuddy.',
  },
};

function shell(path) {
  const page = pages[path];
  const noIndex = '<meta name="robots" content="noindex" />';
  if (preview) return html.replace('</head>', noIndex + '\n  </head>');
  if (!page) return html.replace('</head>', `${noIndex}\n  </head>`);
  const url = new URL(path && path + '/', canonicalBase);
  return html.replace(/<title>.*?<\/title>/, [
    `<title>${page.title}</title>`,
    `<meta name="description" content="${page.description}" />`,
    `<meta property="og:title" content="${page.title}" />`,
    `<meta property="og:description" content="${page.description}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:url" content="${url}" />`,
    path === 'guides/u-guide-1' ? noIndex : '',
  ].filter(Boolean).join('\n    '));
}

for (const path of paths) {
  const folder = new URL(`${path}/`, dist);
  await mkdir(folder, { recursive: true });
  await writeFile(new URL('index.html', folder), shell(path));
}
await writeFile(new URL('index.html', dist), shell(''));
let fallback = shell('404');
if (!preview && process.argv[3]) {
  const previewHtml = await readFile(resolve(process.argv[3], 'index.html'), 'utf8');
  const entryTag = /<script\b[^>]*\btype="module"[^>]*\bsrc="([^"]+)"[^>]*><\/script>/;
  const stylesheet = /<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"[^>]*>/;
  const entry = previewHtml.match(entryTag)?.[1];
  const css = previewHtml.match(stylesheet)?.[1];
  if (!entry?.startsWith('/LOCAL-BUDDY/kiem-thu/assets/') || !css?.startsWith('/LOCAL-BUDDY/kiem-thu/assets/') || !entryTag.test(fallback)) {
    throw new Error('Cannot identify the preview assets for GitHub Pages direct links');
  }
  fallback = fallback.replace(entryTag, (_, rootEntry) => `<script type="module">
if (location.pathname.startsWith('/LOCAL-BUDDY/kiem-thu/')) {
  document.querySelector('link[rel="stylesheet"]').href = ${JSON.stringify(css)};
  await import(${JSON.stringify(entry)});
} else {
  await import(${JSON.stringify(rootEntry)});
}
</script>`);
}
await writeFile(new URL('404.html', dist), fallback);
await writeFile(new URL('sitemap.xml', dist), [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...['', 'guides/'].map(path => `  <url><loc>${new URL(path, canonicalBase)}</loc></url>`),
  '</urlset>',
].join('\n'));
await writeFile(new URL('robots.txt', dist), preview ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nDisallow: /LOCAL-BUDDY/kiem-thu/\nSitemap: ${new URL('sitemap.xml', canonicalBase)}\n`);
