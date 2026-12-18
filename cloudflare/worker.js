/**
 * The website on Cloudflare (wrangler.jsonc). Cloudflare serves the built files itself; only /api comes through here
 * and goes on to the backend in AWS (backend/src/lambda.ts). So the browser sees one address, which the guest cookie
 * needs, and the backend's own address is of no use without the secret.
 */
const problem = (status, code, message) => Response.json({ message, code }, { status, headers: { 'cache-control': 'no-store' } })

export default {
  async fetch(request, env) {
    const { pathname, search } = new URL(request.url)
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    if (!env.API_SECRET) return problem(503, 'NOT_CONNECTED', 'Ekam is being set up. Please try again later.')

    const headers = new Headers(request.headers)
    headers.set('x-ekam-secret', env.API_SECRET)
    headers.set('x-ekam-ip', request.headers.get('cf-connecting-ip') ?? '')
    try {
      return await fetch(new URL(pathname + search, env.API_URL), { method: request.method, headers, body: request.body, redirect: 'manual' })
    } catch (error) {
      console.error('The backend did not answer', error)
      return problem(502, 'UNAVAILABLE', 'We could not reach Ekam. Please try again in a moment.')
    }
  },
}
