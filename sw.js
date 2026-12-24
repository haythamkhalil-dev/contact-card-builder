// Contact Card Builder: the service worker. The browser runs it beside the page, and it keeps a copy of
// the app, so that the app opens without internet. It never sees what is typed in the form.
//
// 1. The copy    which files are in it, and its version
// 2. Installing  saving a new copy, whole or not at all
// 3. Taking over when the new copy replaces the old one
// 4. Answering   giving the page its files from the copy

"use strict";

// ---------------------------------------------------------------------------
// 1. The copy
// ---------------------------------------------------------------------------

// Everything the app needs. tests.js checks that nothing is missing.
const FILES = [
  "index.html",
  "style.css",
  "app.js",
  "offline.js",
  "favicon.svg",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
  "icons/select-arrow.svg",
  "lib/qrcode.js",
  "lib/jspdf.umd.min.js",
  "lib/amiri-font.js",
  "lib/arimo-font.js",
  "lib/amiri-regular.woff2",
  "lib/arimo-regular.woff2",
  "lib/arimo-bold.woff2",
  "lib/readex-pro-latin-wght.woff2",
  "lib/readex-pro-arabic-wght.woff2",
];

// The fingerprint of these files. It must change whenever one of them does, or people keep the
// old version. tests.js checks it and says what to write here.
const VERSION = "99dacde301bc";

// All the sites on haythamkhalil.dev share one storage, hence the prefix.
const PREFIX = "contact-card-builder-";
const CACHE = PREFIX + VERSION;

// Gives the fingerprint of files, given as their contents in the order of FILES.
async function fingerprint(contents) {
  const hash = async function (bytes) {
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    return Array.from(digest, function (byte) { return byte.toString(16).padStart(2, "0"); }).join("");
  };
  const lines = await Promise.all(contents.map(async function (bytes, i) {
    return await hash(bytes) + "  " + FILES[i] + "\n";
  }));
  return (await hash(new TextEncoder().encode(lines.join("")))).slice(0, 12);
}

// ---------------------------------------------------------------------------
// 2. Installing
// ---------------------------------------------------------------------------

self.addEventListener("install", function (event) { event.waitUntil(save()); });

async function save() {
  const saved = await Promise.all(FILES.map(async function (file) {
    // "no-cache" asks the server whether the file changed, and downloads it only if it did.
    const response = await fetch(file, { cache: "no-cache" });
    if (!response.ok) throw new Error(file + ": " + response.status);
    // Read right away: browsers open only a few connections at a time, and an answer that
    // nobody reads can keep one busy, so that the other files never arrive.
    const copy = response.clone();
    return { response: copy, content: await response.arrayBuffer() };
  }));

  // Right after a release, the server can still give some old files. A mix of two versions
  // could break, so it isn't saved. The browser tries again on the next visit.
  const contents = saved.map(function (one) { return one.content; });
  if (await fingerprint(contents) !== VERSION) throw new Error("The files don't belong to version " + VERSION);

  const cache = await caches.open(CACHE);
  await Promise.all(saved.map(function (one, i) { return cache.put(FILES[i], one.response); }));
}

// ---------------------------------------------------------------------------
// 3. Taking over
// ---------------------------------------------------------------------------

// A new version waits until the old one isn't open anywhere, or until the user presses "Reload"
// (see offline.js).
self.addEventListener("message", function (event) {
  if (event.data === "use the new version") self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(removeOld().then(function () {
    // On the first visit, the page that is open now gets its files from here too.
    return self.clients.claim();
  }));
});

// Only this project's old copies. The other sites keep theirs.
async function removeOld() {
  for (const name of await caches.keys()) {
    if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
  }
}

// ---------------------------------------------------------------------------
// 4. Answering
// ---------------------------------------------------------------------------

self.addEventListener("fetch", function (event) {
  const file = event.request.method === "GET" && fileFor(event.request.url);
  if (file) event.respondWith(answer(event.request, file));
});

// The file in the copy that belongs to an address, or null. The app's own address, without a
// file name, is index.html.
function fileFor(address) {
  const url = new URL(address);
  const home = new URL("./", self.location.href);
  if (url.origin !== home.origin || !url.pathname.startsWith(home.pathname)) return null;
  const file = url.pathname.slice(home.pathname.length) || "index.html";
  return FILES.includes(file) ? file : null;
}

async function answer(request, file) {
  // Not caches.match(): that one searches the copies of the other sites too.
  const cache = await caches.open(CACHE);
  return await cache.match(file) || fetch(request);
}
