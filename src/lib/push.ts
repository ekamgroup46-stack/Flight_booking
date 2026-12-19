import { storage } from './storage'

/**
 * Phone and browser notifications ("web push") sent by the admin panel (CRM/documentation/website-integration.md, 3a).
 * Only when the build names the CRM (VITE_CRM_URL). The browser's own "Allow notifications" question is the consent,
 * so this works whatever the cookie choice. The CRM gets the browser's push address and, logged in, a SHA-256 of the
 * login token (never the token), so booking messages reach the right account.
 */
const CRM = (import.meta.env.VITE_CRM_URL ?? '').replace(/\/$/, '')
const WORKER = '/ekam-push-worker.js'
/** This device's choice: whether offers may come too (booking messages always do once allowed). */
const PREFS = 'ekam.push'

export type PushState = 'unsupported' | 'home-screen' | 'blocked' | 'off' | 'on'

const isAppleMobile = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export const pushOffers = (): boolean => storage.get<{ offers?: boolean }>(PREFS)?.offers === true

/** What to show: a button, a Home Screen hint (iPhone), a note that it's blocked, or nothing. */
export async function pushState(): Promise<PushState> {
  if (!CRM) return 'unsupported'
  if (!supported()) return isAppleMobile() && !isStandalone() ? 'home-screen' : 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  const sub = Notification.permission === 'granted' ? await subscription() : null
  if (sub) return 'on'
  // no button the admin panel can't answer yet
  return (await serverKey()) ? 'off' : 'unsupported'
}

let key: Promise<string | null> | null = null
/** The admin panel's public push key, asked once per page; null when it doesn't answer. */
function serverKey(): Promise<string | null> {
  key ??= fetch(`${CRM}/t/push/key`)
    .then(async (r) => (r.ok ? ((await r.json()) as { key?: string }).key || null : null))
    .catch(() => null)
    .then((k) => {
      if (!k) key = null
      return k
    })
  return key
}

async function subscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration('/')
  return (await reg?.pushManager.getSubscription()) ?? null
}

/** Call from a tap: browsers ask only then. */
export async function allowNotifications(offers: boolean): Promise<'on' | 'refused'> {
  if ((await Notification.requestPermission()) !== 'granted') return 'refused'
  const reg = await navigator.serviceWorker.register(WORKER)
  await navigator.serviceWorker.ready
  const publicKey = await serverKey()
  if (!publicKey) throw new Error('The admin panel did not answer')
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromBase64Url(publicKey) }))
  storage.set(PREFS, { offers })
  await tellCrm(sub, offers)
  return 'on'
}

/**
 * After every login and logout, and when "Also send me offers" changes: whose phone this is now. `token` is the
 * session that has just started or ended (null: logged out), as the saved copy may not have caught up yet.
 */
export async function updateNotifications(offers = pushOffers(), token?: string | null): Promise<void> {
  if (!CRM || !supported() || Notification.permission !== 'granted') return
  const sub = await subscription()
  if (!sub) return
  storage.set(PREFS, { offers })
  await tellCrm(sub, offers, token)
}

export async function stopNotifications(): Promise<void> {
  const sub = supported() ? await subscription() : null
  if (!sub) return
  await fetch(`${CRM}/t/push/off`, { method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint }) })
  await sub.unsubscribe()
}

async function tellCrm(sub: PushSubscription, offers: boolean, token: string | null | undefined = undefined) {
  const read = (key: string) => storage.get<{ state?: Record<string, unknown> }>(key)?.state
  const current = token === undefined ? read('ekam.auth')?.token : token
  const login = typeof current === 'string' ? await sha256(current) : undefined
  // a text body, so the browser sends it without asking the CRM's permission first
  await fetch(`${CRM}/t/push`, { method: 'POST', body: JSON.stringify({ ...sub.toJSON(), visitor: read('ekam.consent')?.visitorId, login, offers }) })
}

async function sha256(text: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
}

function fromBase64Url(key: string) {
  const b64 = key.replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '=')), (c) => c.charCodeAt(0))
}
