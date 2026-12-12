import {useState} from 'react'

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

export const Level = ({t}) => <span className={'level ' + t.levelName}>{t.levelName}</span>
