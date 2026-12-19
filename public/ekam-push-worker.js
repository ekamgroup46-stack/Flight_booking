/* Ekam notifications: shows what the admin panel (CRM) sends (CRM/documentation/website-integration.md, 3a).
   No fetch handler, so it doesn't change how the website loads. */
self.addEventListener('push', (event) => {
  let m = null
  try {
    m = event.data && event.data.json()
  } catch {
    m = null
  }
  // a push must always show something, or browsers take the permission away
  const title = (m && m.title) || 'Ekam'
  event.waitUntil(
    self.registration.showNotification(title, {
      body: (m && m.body) || 'You have a new message.',
      tag: m && m.id,
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      data: { url: (m && m.url) || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(self.clients.openWindow(event.notification.data.url))
})
