import {useState} from 'react'
import {api, when, STATUS, pick, useFilter, Level} from './shared.jsx'

export default function StaffApp() {
  const [rows, setRows] = useState(null)
  const [auth, setAuth] = useState({user:'', pass:''})
  const [msg, setMsg] = useState('')
  const run = fn => async () => { try { setMsg(''); await fn() } catch (e) { setMsg(e.message) } }
  const load = run(async () => setRows(await api('/staff/tickets', null, auth)))
  const leave = () => { setAuth({user:'', pass:''}); setRows(null); setMsg('') }
  return <>
    <header><b>BACKUP Staff</b></header>
    <div className="layout solo"><main>
      <Staff rows={rows} auth={auth} setAuth={setAuth} error={msg} load={load} leave={leave}
        advance={id => run(async () => { await api(`/staff/tickets/${id}/advance`, {}, auth); await load() })()}/>
    </main></div>
  </>
}

function Toolbar({list, filter, setFilter, search, setSearch}) {
  return <>
    <div className="stats">{Object.keys(pick).map(k =>
      <button key={k} className={'stat' + (filter === k ? ' sel' : '')} onClick={() => setFilter(k)}><b>{list.filter(pick[k]).length}</b>{k}</button>)}</div>
    <input className="search" placeholder="Search by ticket, office or words" aria-label="Search tickets" value={search} onChange={e => setSearch(e.target.value)}/>
  </>
}

function Staff({rows, auth, setAuth, error, load, advance, leave}) {
  const {shown, bar} = useFilter(rows || [])
  const [show, setShow] = useState(false)
  if (!rows) return <>
    <div className="login">
      <div className="intro"><h2>For college staff only</h2>
        <p>Concerns can contain private details about students.</p>
        <ul><li>Open only what your team needs.</li><li>Do not share or screenshot student details.</li><li>Sign out before leaving a shared computer.</li></ul></div>
      <form onSubmit={e => { e.preventDefault(); load() }}><h1>Staff sign in</h1>
        <label>Username<input autoComplete="username" required value={auth.user} onChange={e => setAuth({...auth, user: e.target.value})}/></label>
        <label>Password<input type={show ? 'text' : 'password'} autoComplete="current-password" required value={auth.pass} onChange={e => setAuth({...auth, pass: e.target.value})}/></label>
        <button type="button" className="link" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'} password</button>
        <button className="main">Sign in</button>{error && <p className="urgent" role="alert">{error}</p>}
        <small>No account or forgot your password? Contact the college IT help desk.</small></form>
    </div>
    <div className="cards info">{[['Reply targets', 'High: 1 working day. Normal: 2. Low: 5. Critical: contact the student at once.'],
      ['Who sees what', 'Department staff see regular concerns. Personal, harassment and safety concerns open only for counsellors.'],
      ['How a concern closes', 'Assign it, start work, then the student confirms that it is fixed.']].map(([title, text]) =>
      <div className="box" key={title}><b>{title}</b><p>{text}</p></div>)}</div>
  </>
  return <>
    <div className="head"><div><h1>Concern desk</h1><small>Most urgent first</small></div>
      <div className="row"><button onClick={load}>Refresh</button><button onClick={leave}>Sign out</button></div></div>
    <Progress rows={rows}/>
    <Toolbar {...bar}/>
    <div className="scroll"><table>
      <thead><tr>{['Ticket','Concern','Office','Urgency','Reply by','Status','Action'].map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{shown.map(t => <tr key={t.id}>
        <td><b>{t.code}</b></td><td>{t.summary}<small>{t.name || 'Name hidden'}</small></td><td>{t.office}</td><td><Level t={t}/></td>
        <td>{when(t.due)}{t.escalated && <small className="late">Overdue</small>}</td><td>{STATUS[t.status]}</td>
        <td>{t.summary === 'Confidential' ? <small>Counsellor only</small> : t.status < 2 ? <button onClick={() => advance(t.id)}>{t.status ? 'Start work' : 'Assign'}</button> : <small>{t.status === 2 ? 'Awaiting student' : 'Closed'}</small>}</td>
      </tr>)}</tbody>
    </table></div>
    {!shown.length && <div className="empty">No concerns match this filter.</div>}
  </>
}

function Progress({rows}) {
  const solved = rows.filter(pick.Resolved).length
  const percent = rows.length ? Math.round(100 * solved / rows.length) : 0
  const stuck = rows.filter(t => t.status < 3 && (t.escalated || t.level === 3))
  const offices = [...new Set(rows.map(t => t.office))]
  return <div className="progress">
    <section><h3>Are problems getting solved?</h3>
      <div className="ring" style={{'--p': percent + '%'}}><b>{percent}%</b></div>
      <p>{solved} solved, {rows.length - solved} still pending</p></section>
    <section><h3>Office wise</h3>
      {offices.map(o => { const all = rows.filter(t => t.office === o), done = all.filter(pick.Resolved).length
        return <div className="meter" key={o}><div><span>{o}</span><small>{done} of {all.length} solved</small></div><i><em style={{width: 100 * done / all.length + '%'}}/></i></div> })}
      {!offices.length && <small>No concerns yet.</small>}</section>
    <section><h3>Needs attention</h3>
      {stuck.slice(0, 4).map(t => <p key={t.id} className="alert"><b>{t.code}</b> {t.office}<small>{t.level === 3 ? 'Critical and not closed' : 'Reply time passed'}</small></p>)}
      {!stuck.length && <p className="ok">Nothing is critical or overdue.</p>}</section>
  </div>
}
