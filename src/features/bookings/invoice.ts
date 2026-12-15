import { appConfig } from '@/config/app.config'
import { SERVICES, type ServiceId } from '@/config/services'
import { dateOf } from '@/lib/dates'
import { downloadFile } from '@/lib/files'
import { formatDate, formatMoney } from '@/lib/format'
import type { Booking } from '@/services/bookings/types'

/**
 * A GST tax invoice for a booking, as a printable HTML file. The rates and SAC headings follow Indian GST on
 * travel (passenger transport 9964, goods transport 9965), but Ekam's GSTIN is a placeholder: this is a
 * phase-1 sample, not a valid tax document.
 */
const GST: Record<ServiceId, { rate: number; sac: string; what: string }> = {
  flights: { rate: 5, sac: '9964', what: 'Passenger transport by air' },
  trains: { rate: 5, sac: '9964', what: 'Passenger transport by rail' },
  buses: { rate: 5, sac: '9964', what: 'Passenger transport by road' },
  cabs: { rate: 5, sac: '9964', what: 'Passenger transport by road (cab rental)' },
  cargo: { rate: 18, sac: '9965', what: 'Goods transport' },
}
const EKAM_GSTIN = '29AAACE0000A1Z5'
const EKAM_STATE = '29'

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

export function invoiceNumber(b: Booking) {
  return `EKI/${b.createdAt.slice(2, 4)}-${String(Number(b.createdAt.slice(2, 4)) + 1).padStart(2, '0')}/${b.id.slice(2)}`
}

export function downloadInvoice(b: Booking) {
  const g = GST[b.service]
  const total = b.pricing.total
  const taxable = Math.round((total / (1 + g.rate / 100)) * 100) / 100
  const tax = Math.round((total - taxable) * 100) / 100
  const buyerGstin = b.contact.gstin?.trim()
  // same state as Ekam (Karnataka): CGST + SGST; otherwise IGST
  const intra = !buyerGstin || buyerGstin.startsWith(EKAM_STATE)
  const money = (n: number) => formatMoney(Math.round(n))
  const rows = b.pricing.lines
    .filter((l) => l.amount !== 0)
    .map((l) => `<tr><td>${esc(l.label)}</td><td class="r">${l.amount < 0 ? '−' + money(-l.amount) : money(l.amount)}</td></tr>`)
    .join('')
  const cancelled = b.status === 'cancelled'

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Tax invoice ${esc(invoiceNumber(b))}</title>
<style>
body{font:14px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0e1a36;max-width:780px;margin:32px auto;padding:0 24px}
h1{font-size:22px;margin:0}h2{font-size:14px;margin:24px 0 8px;text-transform:uppercase;letter-spacing:.06em;color:#55607a}
.top{display:flex;justify-content:space-between;gap:24px;border-bottom:2px solid #0e1a36;padding-bottom:16px}
.muted{color:#55607a}.r{text-align:right}table{width:100%;border-collapse:collapse}td,th{padding:8px 0;border-bottom:1px solid #e3e7ef;text-align:left}
th{font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:#55607a}.total td{font-weight:700;font-size:16px;border-bottom:0}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:24px}.note{margin-top:28px;padding:12px 14px;border-radius:10px;background:#fff6e0;font-size:12.5px}
.stamp{display:inline-block;margin-top:6px;padding:2px 10px;border-radius:99px;background:#fde2e2;color:#a11;font-weight:700;font-size:12px}
@media print{.note{break-inside:avoid}}
</style></head><body>
<div class="top"><div><h1>Tax invoice</h1><div class="muted">${esc(appConfig.brand.legalName)}<br>${esc(appConfig.brand.address)}<br>GSTIN ${EKAM_GSTIN}</div></div>
<div class="r"><strong>${esc(invoiceNumber(b))}</strong><br><span class="muted">Date ${esc(formatDate(b.createdAt.slice(0, 10), 'medium'))}<br>Booking ${esc(b.id)} · ${esc(b.reference.label)} ${esc(b.reference.value)}</span>${cancelled ? '<br><span class="stamp">Cancelled · credit note issued</span>' : ''}</div></div>
<div class="grid"><div><h2>Billed to</h2>${esc(buyerGstin ? `GSTIN ${buyerGstin}` : 'Unregistered customer')}<br>${esc(b.contact.email)}</div>
<div><h2>Service</h2>${esc(SERVICES[b.service].label)} · ${esc(b.item.title)}<br><span class="muted">${esc(formatDate(dateOf(b.item.start), 'medium'))} · ${esc(b.item.subtitle)}</span></div></div>
<h2>Charges</h2><table><tbody>${rows}${b.pricing.discount ? `<tr><td>Discount${b.coupon ? ` (${esc(b.coupon.code)})` : ''}</td><td class="r">−${money(b.pricing.discount)}</td></tr>` : ''}
<tr class="total"><td>Total paid (incl. GST)</td><td class="r">${money(total)}</td></tr></tbody></table>
<h2>GST summary</h2><table><thead><tr><th>SAC</th><th>Description</th><th class="r">Taxable value</th>${intra ? `<th class="r">CGST ${g.rate / 2}%</th><th class="r">SGST ${g.rate / 2}%</th>` : `<th class="r">IGST ${g.rate}%</th>`}</tr></thead>
<tbody><tr><td>${g.sac}</td><td>${esc(g.what)}</td><td class="r">${formatMoney(taxable)}</td>${intra ? `<td class="r">${formatMoney(tax / 2)}</td><td class="r">${formatMoney(tax / 2)}</td>` : `<td class="r">${formatMoney(tax)}</td>`}</tr></tbody></table>
<p class="muted">Paid via ${esc(b.payment.label)} · transaction ${esc(b.payment.txnId)} on ${esc(formatDate(b.payment.paidAt.slice(0, 10), 'medium'))}.</p>
<div class="note"><strong>Sample invoice.</strong> This prototype takes no real payment, and the GSTIN above is a placeholder. Real tax invoices are issued by the supplier (airline, railway, operator) and by Ekam for its own service fee.</div>
</body></html>`
  downloadFile(`ekam-invoice-${b.id}.html`, html, 'text/html')
}
