import {useState} from 'react'
import checkIcon from './assets/check.svg'
import chevronIcon from './assets/chevron.svg'

export const STATUS = ['Received', 'Assigned', 'In progress', 'Resolved']
export const when = s => new Date(s).toLocaleString('en-IN', {weekday:'short', day:'numeric', month:'short', hour:'numeric', minute:'2-digit'})

export async function api(path, body, auth) {
  const r = await fetch('/api' + path, {method: body ? 'POST' : 'GET',
    headers: {'Content-Type':'application/json', ...(auth && {'X-User': auth.user, 'X-Key': auth.pass})}, body: body && JSON.stringify(body)})
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || 'Could not reach the server')
  return r.json()
}

export const pick = {All: () => true, Open: t => t.status < 3, Critical: t => t.level === 3 && t.status < 3, Overdue: t => t.escalated, Resolved: t => t.status === 3}

export function useFilter(list) {
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const shown = list.filter(t => pick[filter](t) && `${t.code} ${t.office} ${t.summary}`.toLowerCase().includes(search.toLowerCase()))
  return {shown, bar: {list, filter, setFilter, search, setSearch}}
}

export const Level = ({t}) => <span className={'level ' + (t.levelName || '')}>{t.levelName}</span>

export function Chip({selected, onClick, children}) {
  return (
    <button type="button" className={'chip' + (selected ? ' sel' : '')} onClick={onClick}>
      {selected && <img src={checkIcon} alt="" width={18} height={18} />}
      <span>{children}</span>
    </button>
  )
}

export function SelectField({children, ...props}) {
  return (
    <div className="select-wrap">
      <select {...props}>{children}</select>
      <img src={chevronIcon} alt="" width={16} height={16} className="select-chevron" />
    </div>
  )
}

export function BrandLockup({subtitle, onClick}) {
  const content = <>
    <span className="brand-wordmark brand-title">BACKUP</span>
    <span className="brand-divider" aria-hidden="true" />
    <span className="brand-sub flex-copy">{subtitle}</span>
  </>
  if (onClick) return <button type="button" className="brand-lockup" onClick={onClick}>{content}</button>
  return <div className="brand-lockup static">{content}</div>
}
