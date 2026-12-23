/* Partage depuis une autre appli du téléphone (« Partager → WE GO GYM ») : chargé par le service worker.
   Les fichiers restent sur le téléphone : posés dans un cache, puis lus et effacés par l'écran « shared ». */
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'POST' || request.url !== new URL('share', self.registration.scope).href) return;
  event.respondWith(receive(request));
});

async function receive(request) {
  try {
    const files = (await request.formData()).getAll('files').filter((f) => typeof f !== 'string' && f.size > 0).slice(0, 10);
    await caches.delete('shared-files');
    const cache = await caches.open('shared-files');
    await Promise.all(
      files.map((f, i) =>
        cache.put(new URL(`shared-file/${i}`, self.registration.scope), new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name), 'x-modified': String(f.lastModified) } })),
      ),
    );
  } catch {
    // rien de lisible : l'écran le dira
  }
  return Response.redirect(new URL('#/shared', self.registration.scope), 303);
}
