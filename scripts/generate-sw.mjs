import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const OUT_DIR = path.resolve('out');
const SW_PATH = path.join(OUT_DIR, 'sw.js');

const EXCLUDED_FILES = new Set([
  '_headers',
  '_redirects',
  'sw.js',
  '404.html',
  '_not-found.html',
  '_not-found.txt',
  '404.txt',
]);

const EXACT_PUBLIC_FILES = new Set([
  'manifest.json',
  'icon.svg',
  'apple-touch-icon.png',
]);

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

function toPosixRel(fullPath) {
  return path.relative(OUT_DIR, fullPath).split(path.sep).join('/');
}

function mapToPrecacheUrl(relPath) {
  const baseName = path.posix.basename(relPath);
  if (EXCLUDED_FILES.has(relPath) || EXCLUDED_FILES.has(baseName)) {
    return null;
  }
  if (relPath.endsWith('.map')) {
    return null;
  }
  if (relPath === 'index.html') {
    return '/';
  }
  if (relPath.startsWith('lab/') && relPath.endsWith('.html')) {
    return `/${relPath.slice(0, -'.html'.length)}`;
  }
  if (EXACT_PUBLIC_FILES.has(relPath)) {
    return `/${relPath}`;
  }
  if (relPath.startsWith('icons/') && relPath.endsWith('.png')) {
    return `/${relPath}`;
  }
  if (relPath.startsWith('_next/static/')) {
    return `/${relPath}`;
  }
  if (
    relPath.endsWith('.txt') &&
    !baseName.startsWith('404') &&
    !baseName.startsWith('_not-found') &&
    !relPath.startsWith('404/') &&
    !relPath.startsWith('_not-found/')
  ) {
    if (relPath === 'index.txt' || relPath.startsWith('lab/')) {
      return `/${relPath}`;
    }
  }
  return null;
}

if (!fs.existsSync(OUT_DIR)) {
  console.error(`Error: ${OUT_DIR} does not exist. Run "next build" first.`);
  process.exit(1);
}

const files = walkFiles(OUT_DIR);
const entries = [];

for (const fullPath of files) {
  const relPath = toPosixRel(fullPath);
  const url = mapToPrecacheUrl(relPath);
  if (!url) continue;
  entries.push({ relPath, url, fullPath });
}

entries.sort((a, b) => a.url.localeCompare(b.url));

const hash = crypto.createHash('sha256');
for (const entry of entries) {
  hash.update(entry.relPath);
  hash.update('\0');
  hash.update(fs.readFileSync(entry.fullPath));
  hash.update('\0');
}

const versionHash = hash.digest('hex').slice(0, 12);
const cacheName = `genetik-static-${versionHash}`;
const precacheUrls = Array.from(new Set(entries.map((e) => e.url)));

const swSource = `/* eslint-disable */
const CACHE_NAME = '${cacheName}';
const PRECACHE_URLS = ${JSON.stringify(precacheUrls, null, 2)};
const PRECACHE_SET = new Set(PRECACHE_URLS);

function normalizePathname(pathname) {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

function isStaticAsset(pathname) {
  return (
    pathname.startsWith('/_next/static/') ||
    pathname.startsWith('/icons/') ||
    pathname === '/manifest.json' ||
    pathname === '/icon.svg' ||
    pathname === '/apple-touch-icon.png' ||
    pathname.endsWith('.txt')
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const normalizedPath = normalizePathname(url.pathname);

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => response)
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          const match = await cache.match(normalizedPath);
          if (match) return match;
          const fallback = await cache.match('/');
          return fallback || Response.error();
        })
    );
    return;
  }

  if (PRECACHE_SET.has(normalizedPath) || isStaticAsset(normalizedPath)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(normalizedPath);
        if (cached) return cached;
        const response = await fetch(request);
        if (response && response.ok && response.type === 'basic') {
          cache.put(normalizedPath, response.clone());
        }
        return response;
      })
    );
  }
});
`;

fs.writeFileSync(SW_PATH, swSource, 'utf8');
console.log(
  `Generated out/sw.js (${cacheName}) with ${precacheUrls.length} precached URLs.`
);
