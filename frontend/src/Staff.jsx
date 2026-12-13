import {useState} from 'react'
import {api, when, STATUS, pick, useFilter, Level, BrandLockup} from './shared.jsx'
import lockHeaderIcon from './assets/lock-header.svg'

export default function StaffApp() {
  const [rows, setRows] = useState(null)
  const [auth, setAuth] = useState({user:'', pass:''})
  const [msg, setMsg] = useState('')
  const run = fn => async () => { try { setMsg(''); await fn() } catch (e) { setMsg(e.message) } }
  const load = run(async () => setRows(await api('/staff/tickets', null, auth)))
  const leave = () => { setAuth({user:'', pass:''}); setRows(null); setMsg('') }
  return <>
    <header className="site-header">
      <BrandLockup subtitle="Staff Portal"/>
      <div className="workspace-badge flex-copy">
        <img src={lockHeaderIcon} alt="" width={16} height={16}/>
        <span>Confidential</span>
      </div>
    </header>
    <div className="layout solo">
      <main className="staff-main">
        <Staff rows={rows} auth={auth} setAuth={setAuth} error={msg} load={load} leave={leave}
          advance={id => run(async () => { await api(`/staff/tickets/${id}/advance`, {}, auth); await load() })()}/>
      </main>
    </div>
  </>
}

function Toolbar({list, filter, setFilter, search, setSearch}) {
  return <>
    <div className="stats">
      {Object.keys(pick).map(k => (
        <button type="button" key={k} className={'stat' + (filter === k ? ' sel' : '')} onClick={() => setFilter(k)}>
          <span className="display-stat">{list.filter(pick[k]).length}</span>
          <span className="label">{k}</span>
        </button>
      ))}
    </div>
    <input placeholder="Search by ticket, office or words" aria-label="Search tickets" value={search} onChange={e => setSearch(e.target.value)}/>
  </>
}

function Staff({rows, auth, setAuth, error, load, advance, leave}) {
  const {shown, bar} = useFilter(rows || [])
  const [show, setShow] = useState(false)
  if (!rows) return <div key="login" className="page-view page-rise">
    <div className="login">
      <div className="intro">
        <h2>For college staff only</h2>
        <p>Concerns can contain private details about students.</p>
        <ul>
          <li>Open only what your team needs.</li>
          <li>Do not share or screenshot student details.</li>
          <li>Sign out before leaving a shared computer.</li>
        </ul>
      </div>
      <form onSubmit={e => { e.preventDefault(); load() }}>
        <h1 className="staff-h1">Staff sign in</h1>
        <div className="field-group">
          <label htmlFor="staff-user">Username</label>
          <input id="staff-user" autoComplete="username" required value={auth.user} onChange={e => setAuth({...auth, user: e.target.value})}/>
        </div>
        <div className="field-group">
          <label htmlFor="staff-pass">Password</label>
          <input id="staff-pass" type={show ? 'text' : 'password'} autoComplete="current-password" required value={auth.pass} onChange={e => setAuth({...auth, pass: e.target.value})}/>
        </div>
        <button type="button" className="btn-link" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'} password</button>
        <button className="btn-primary btn-lg btn-full">Sign in</button>
        {error && <p className="alert-inline" role="alert">{error}</p>}
        <small className="small-muted">No account or forgot your password? Contact the college IT help desk.</small>
      </form>
    </div>
    <div className="info-grid">
      {[
        ['Reply targets', 'High: 1 working day. Normal: 2. Low: 5. Critical: contact the student at once.'],
        ['Who sees what', 'Department staff see regular concerns. Personal, harassment and safety concerns open only for counsellors.'],
        ['How a concern closes', 'Assign it, start work, then the student confirms that it is fixed.']
      ].map(([title, text]) => (
        <div className="info-card" key={title}>
          <b>{title}</b>
          <p>{text}</p>
        </div>
      ))}
    </div>
  </div>
  return <div key="desk" className="page-view page-rise">
    <div className="head">
      <div className="head-title">
        <h1 className="staff-h1">Concern desk</h1>
        <small className="small-muted">Most urgent first</small>
      </div>
      <div className="row">
        <button type="button" className="btn-secondary" onClick={load}>Refresh</button>
        <button type="button" className="btn-secondary" onClick={leave}>Sign out</button>
      </div>
    </div>
    <Progress rows={rows}/>
    <Toolbar {...bar}/>
    <div className="scroll">
      <table>
        <thead>
          <tr>{['Ticket','Concern','Office','Urgency','Reply by','Status','Action'].map(h => <th key={h}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {shown.map(t => (
            <tr key={t.id}>
              <td><b>{t.code}</b></td>
              <td>{t.summary}<span className="sub">{t.name || 'Name hidden'}</span></td>
              <td>{t.office}</td>
              <td><Level t={t}/></td>
              <td>{when(t.due)}{t.escalated && <span className="late">Overdue</span>}</td>
              <td>{STATUS[t.status]}</td>
              <td>
                {t.summary === 'Confidential'
                  ? <span className="action-muted">Counsellor only</span>
                  : t.status < 2
                    ? <button type="button" className="btn-secondary" onClick={() => advance(t.id)}>{t.status ? 'Start work' : 'Assign'}</button>
                    : <span className="action-muted">{t.status === 2 ? 'Awaiting student' : 'Closed'}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    {!shown.length && <div className="empty">No concerns match this filter.</div>}
  </div>
}

function Progress({rows}) {
  const solved = rows.filter(pick.Resolved).length
  const percent = rows.length ? Math.round(100 * solved / rows.length) : 0
  const stuck = rows.filter(t => t.status < 3 && (t.escalated || t.level === 3))
  const offices = [...new Set(rows.map(t => t.office))]
  return (
    <div className="progress">
      <section className="ring-card">
        <h3>Are problems getting solved?</h3>
        <div className="ring" style={{'--p': percent + '%'}}><b>{percent}%</b></div>
        <p>{solved} solved, {rows.length - solved} still pending</p>
      </section>
      <section>
        <h3>Office wise</h3>
        {offices.map(o => {
          const all = rows.filter(t => t.office === o)
          const done = all.filter(pick.Resolved).length
          return (
            <div className="meter" key={o}>
              <div className="meter-head"><span>{o}</span><small>{done} of {all.length} solved</small></div>
              <i><em style={{width: 100 * done / all.length + '%'}}/></i>
            </div>
          )
        })}
        {!offices.length && <small className="small-muted">No concerns yet.</small>}
      </section>
      <section>
        <h3>Needs attention</h3>
        {stuck.slice(0, 4).map(t => (
          <div key={t.id} className="attention-item">
            <b>{t.code} {t.office}</b>
            <small>{t.level === 3 ? 'Critical and not closed' : 'Reply time passed'}</small>
          </div>
        ))}
        {!stuck.length && <p className="ok">Nothing is critical or overdue.</p>}
      </section>
    </div>
  )
}
