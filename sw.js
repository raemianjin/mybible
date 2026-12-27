// 한영성경 PWA service worker — v2.3.6
// 배포 규칙(이미 띄워진 화면이 있어도 안전하게):
//  - 화면(index.html·페이지 이동)은 '인터넷 먼저': 새로 배포하면 다음에 열 때 바로 새 화면. 인터넷이 없으면 저장본.
//  - 성경 본문·사전·아이콘은 '저장본 먼저': 버전마다 캐시 이름이 바뀌므로 새 버전에서 한 번만 새로 받는다.
//  - 새 서비스워커는 바로 자리를 잡고(skipWaiting/claim) 옛 캐시를 지운다.
const VER = '2.3.6';
const CACHE = 'hanyoung-bible-' + VER;
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('hanyoung-bible') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isPage(req, url) {
  return req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;          // 바깥 사이트(주보·구글 등)는 건드리지 않음

  if (isPage(req, url) || url.pathname.endsWith('/sw.js')) {
    // 인터넷 먼저
    e.respondWith(
      fetch(req, { cache: 'no-store' }).then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}); }
        return res;
      }).catch(() => caches.match(req).then(hit => hit || caches.match('./index.html')))
    );
    return;
  }
  // 저장본 먼저 (성경 JSON, 사전 TSV, 아이콘 등)
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}); }
      return res;
    }))
  );
});
