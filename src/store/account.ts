import { appConfig } from '@/config/app.config'
import { ApiError, getErrorMessage } from '@/lib/api/errors'
import { accountApi, type AccountSnapshot } from '@/services/account/api'
import { useAuthStore } from './auth.store'
import { toast } from './toast.store'

/**
 * Keeps the account stores (wallet, travellers, fare locks, alerts, notifications, searches, language) in step with the backend.
 * Each store registers what it takes from an account snapshot; every request's answer is handed to all of them.
 * In demo mode none of this runs: the stores are the only copy.
 */
export const isDemo = appConfig.api.useMocks

const EMPTY: AccountSnapshot = { wallet: { balance: 0, points: 0, entries: [] }, travellers: [], fareLocks: [], alerts: [], notifications: [], searches: {} }

let current = EMPTY
const readers: Array<(account: AccountSnapshot) => void> = []

/** Called once by each account store. A store loaded later starts with what has already arrived. */
export function onAccount(read: (account: AccountSnapshot) => void) {
  if (isDemo) return
  readers.push(read)
  read(current)
}

function apply(account: AccountSnapshot) {
  current = account
  for (const read of readers) read(account)
}

/** Changes when someone logs in or out, so nothing queued for one person reaches another. */
let session = 0
let latest = 0
let queue: Promise<unknown> = Promise.resolve()

/**
 * Sends one account request and resolves to whether it worked; a failure is shown as a toast. Requests go one
 * at a time and only the last answer is applied, so quick taps never flicker back to an older state.
 */
function send(request: () => Promise<AccountSnapshot>, quiet = false): Promise<boolean> {
  const mine = ++latest
  const owner = session
  const run = queue.then(async () => {
    if (owner !== session) return false
    try {
      const account = await request()
      if (owner === session && mine === latest) apply(account)
      return true
    } catch (e) {
      // an ended session has its own message (app/liveSession.ts)
      if (owner !== session || quiet || (e instanceof ApiError && e.code === 'SESSION_EXPIRED')) return false
      toast.error('That didn’t go through', getErrorMessage(e))
      // the store may already show the change: put back what is really there
      void refreshAccount()
      return false
    }
  })
  queue = run
  return run
}

/** With a backend, and logged in: for what is stored for members only. */
export const isMember = (): boolean => !isDemo && !!useAuthStore.getState().token

/** Sends a change to the backend. In demo mode the store's own change is all there is. */
export const saveAccount = (request: () => Promise<AccountSnapshot>): Promise<boolean> => (isDemo ? Promise.resolve(true) : send(request))

/** Reloads the account, e.g. after a booking, whose wallet steps and notices the backend does itself. */
export const refreshAccount = (): Promise<boolean> => (isDemo ? Promise.resolve(true) : send(accountApi.get, true))

/** Someone logged in or out: forget the previous person's account, then load the new one. */
export function switchAccount(): Promise<boolean> {
  session++
  queue = Promise.resolve()
  apply(EMPTY)
  return refreshAccount()
}
