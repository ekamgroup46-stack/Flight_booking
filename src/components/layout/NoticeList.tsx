import { Link } from 'react-router'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { toLocalDateTime } from '@/lib/dates'
import { formatDateTime } from '@/lib/format'
import type { AppNotice } from '@/store/notifications.store'
import s from './NoticeList.module.css'

/** Notifications as a list: the header bell (compact) and Account → Notifications. */
export function NoticeList({ items, onOpen, onRemove, compact }: { items: AppNotice[]; onOpen: (id: string) => void; onRemove?: (id: string) => void; compact?: boolean }) {
  return (
    <ul className={cn(s.notices, compact && s.compact)}>
      {items.map((n) => {
        const body = (
          <>
            <span className={s.dot} data-kind={n.kind} aria-hidden />
            <span className={s.main}>
              <strong>{n.title}</strong>
              <span>{n.body}</span>
              <em>{formatDateTime(toLocalDateTime(new Date(n.at)))}</em>
            </span>
          </>
        )
        return (
          <li key={n.id} className={cn(s.notice, !n.read && s.unread)}>
            {n.href ? (
              <Link to={n.href} className={s.link} onClick={() => onOpen(n.id)}>
                {body}
              </Link>
            ) : (
              <button type="button" className={s.link} onClick={() => onOpen(n.id)}>
                {body}
              </button>
            )}
            {onRemove && (
              <button type="button" className={s.remove} onClick={() => onRemove(n.id)} aria-label={`Dismiss: ${n.title}`}>
                <X />
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
