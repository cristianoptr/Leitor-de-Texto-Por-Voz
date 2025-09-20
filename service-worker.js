// Service Worker para o Leitor TTS
const CACHE_NAME = 'leitor-tts-v4';
const urlsToCache = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.svg',
  './icon-512.svg',
  './voice-storage.js',

  './vozes/thalita-multilingual.mp3',
  './vozes/florian-multilingual.mp3',
  './vozes/seraphina-multilingual.mp3',
  './vozes/william-multilingual.mp3',
  './vozes/andrew-multilingual.mp3',
  './vozes/ava-multilingual.mp3',
  './vozes/brian-multilingual.mp3',
  './vozes/emma-multilingual.mp3',
  './vozes/remy-multilingual.mp3',
  './vozes/vivienne-multilingual.mp3',
  './vozes/giuseppe-multilingual.mp3',
  './vozes/hyunsu-multilingual.mp3',
  './vozes/antonio-multilingual.mp3',
  './vozes/francisca-multilingual.mp3',
  './vozes/raquel-multilingual.mp3',
  './vozes/yunjian-multilingual.mp3',
  './vozes/yunxia-multilingual.mp3',
  './vozes/yunyang-multilingual.mp3',
  './vozes/zhiwei-multilingual.mp3'
];

// Instalação do Service Worker
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        return cache.addAll(urlsToCache);
      })
  );
});

// Estratégia de cache: Cache First, falling back to network
self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request)
      .then(response => {
        if (response) {
          return response;
        }
        return fetch(event.request);
      })
  );
});

// Ativação e limpeza de caches antigos
self.addEventListener('activate', event => {
  const cacheWhitelist = [CACHE_NAME];
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheWhitelist.indexOf(cacheName) === -1) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});