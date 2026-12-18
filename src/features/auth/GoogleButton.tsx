import { useEffect, useRef, useState } from 'react'
import { appConfig } from '@/config/app.config'
import s from './Auth.module.css'

/** The parts of Google Identity Services (https://accounts.google.com/gsi/client) used here. */
interface GoogleIdentity {
  initialize(options: { client_id: string; callback: (answer: { credential?: string }) => void; ux_mode?: 'popup'; context?: 'signin' | 'signup' }): void
  renderButton(parent: HTMLElement, options: Record<string, string | number>): void
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdentity } }
  }
}

let loading: Promise<GoogleIdentity> | null = null
/** Loads Google's script once per page; a failed load can be tried again. */
function loadGoogle(): Promise<GoogleIdentity> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id)
  loading ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = Object.assign(document.createElement('script'), { src: 'https://accounts.google.com/gsi/client', async: true })
    script.onload = () => (window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error('Google sign-in did not start')))
    script.onerror = () => reject(new Error('Google sign-in could not load'))
    document.head.append(script)
  }).catch((error: unknown) => {
    loading = null
    throw error
  })
  return loading
}

export const googleLoginEnabled = () => !!appConfig.auth.googleClientId

/**
 * "Continue with Google": Google draws the button itself (its own frame and branding) and hands back an ID token,
 * which `onCredential` sends to the backend. Shown only when a Google client ID is configured.
 */
export function GoogleButton({ signup, disabled, onCredential, onError }: { signup: boolean; disabled?: boolean; onCredential: (credential: string) => void; onError: (message: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const latest = useRef({ onCredential, onError })
  useEffect(() => {
    latest.current = { onCredential, onError }
  })
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let gone = false
    loadGoogle()
      .then((google) => {
        const el = box.current
        if (gone || !el) return
        google.initialize({
          client_id: appConfig.auth.googleClientId,
          ux_mode: 'popup',
          context: signup ? 'signup' : 'signin',
          callback: ({ credential }) => (credential ? latest.current.onCredential(credential) : latest.current.onError('Google didn’t finish signing you in. Try again.')),
        })
        el.replaceChildren()
        google.renderButton(el, { type: 'standard', theme: 'outline', size: 'large', shape: 'pill', text: signup ? 'signup_with' : 'continue_with', logo_alignment: 'center', width: Math.min(400, Math.round(el.clientWidth)) })
      })
      .catch(() => !gone && setFailed(true))
    return () => {
      gone = true
    }
  }, [signup])

  if (failed) return <p className={s.hint}>Google sign-in couldn’t load. Use your mobile number instead.</p>
  return <div ref={box} className={s.google} aria-disabled={disabled || undefined} />
}
