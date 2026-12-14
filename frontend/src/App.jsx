import {useEffect, useState} from 'react'
import {api, when, STATUS, pick, useFilter, Level, Chip, SelectField, BrandLockup} from './shared.jsx'
import micIcon from './assets/mic.svg'
import attachIcon from './assets/attach.svg'
import lockIcon from './assets/lock.svg'
import callIcon from './assets/call.svg'

const DANGER = /suicid|kill (myself|me|him|her)|end my life|want to die|self.?harm|hurt (myself|me)|assault|in danger|not safe|unsafe|marna chahta|mar jana|jaan de|आत्महत्या|मरना/i
const STEPS = {home:0, found:1, ask:2, review:3, track:4}
const CATEGORIES = ['Scholarship','Fees','Exams','Academic','Hostel','Technical','Administrative','Personal','Other']
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }

export default function App() {
  const [nav, setNav] = useState({page: 'home', dir: 'initial', prevStep: 0})
  const page = nav.page
  const [form, setForm] = useState(() => ({text: load('draft', ''), topic:'', name:'', private:false}))
  const [info, setInfo] = useState(null)
  const [detail, setDetail] = useState('')
  const [otherName, setOtherName] = useState('')
  const [summary, setSummary] = useState('')
  const [ticket, setTicket] = useState(null)
  const [mine, setMine] = useState([])
  const [msg, setMsg] = useState('')
  const [raised, setRaised] = useState(false)
  const set = patch => setForm(f => ({...f, ...patch}))
  const go = next => {
    setMsg('')
    setNav(cur => {
      if (cur.page === next) return cur
      const fromStep = STEPS[cur.page]
      const toStep = STEPS[next]
      const dir = fromStep !== undefined && toStep !== undefined
        ? (toStep >= fromStep ? 'forward' : 'backward')
        : 'rise'
      return {page: next, dir, prevStep: fromStep ?? toStep ?? 0}
    })
    window.scrollTo(0, 0)
  }
  const run = fn => async () => { try { setMsg(''); await fn() } catch (e) { setMsg(e.message) } }
  useEffect(() => localStorage.setItem('draft', JSON.stringify(form.text)), [form.text])

  const type = text => {
    if (DANGER.test(text) && !DANGER.test(form.text)) go('crisis')
    set({text})
  }
  const analyse = async (topic = form.topic) => {
    const a = await api('/analyse', {text: form.text, topic})
    set({topic}); setInfo(a); setDetail(''); setOtherName(''); setRaised(false); setSummary(form.text)
    go(a.crisis ? 'crisis' : 'found')
  }
  const start = run(async () => {
    if (!form.text.trim() && !form.topic) return setMsg('Write a line about the problem, or pick a topic.')
    await analyse()
  })
  const open = async token => { setTicket({...await api('/tickets/' + token), token}); go('track') }
  const hasQuestions = Boolean(info?.question && (!info.sensitive || info.category === 'Personal'))
  const detailText = detail === 'For someone else' && otherName.trim() ? `${detail}: ${otherName.trim()}` : detail
  const send = extra => run(async () => {
    const {token} = await api('/tickets', {...form, summary: summary + (detailText && ` (${detailText})`), raise_level: raised, ...extra})
    localStorage.setItem('tokens', JSON.stringify([token, ...load('tokens', [])]))
    setForm({text:'', topic:'', name:'', private:false}); setSummary(''); setDetail(''); setOtherName('')
    await open(token)
  })
  const showMine = run(async () => {
    const list = await Promise.all(load('tokens', []).map(t => api('/tickets/' + t).then(x => ({...x, token:t})).catch(() => null)))
    setMine(list.filter(Boolean)); go('mine')
  })
  const speak = () => {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!R) return setMsg('Voice typing is not supported in this browser.')
    const r = new R(); r.lang = document.getElementById('lang').value
    r.onresult = e => type(`${form.text} ${e.results[0][0].transcript}`.trim())
    r.onerror = () => setMsg('Could not hear you. Please type instead.')
    r.start()
  }

  const Back = ({to}) => <button type="button" className="btn-link" onClick={() => go(to)}>‹ Back</button>
  const privacy = (
    <div className="privacy-field">
      <label className="switch">
        <span className="switch-text">
          <b>Keep my name private</b>
          <small>Staff see the issue, not who sent it</small>
        </span>
        <input type="checkbox" checked={form.private} onChange={e => set({private: e.target.checked})}/>
      </label>
      {!form.private && <input placeholder="Your name (optional)" aria-label="Your name" value={form.name} onChange={e => set({name: e.target.value})}/>}
    </div>
  )

  const solo = ['mine','crisis'].includes(page)
  const largeGap = ['track','mine','solved','crisis'].includes(page)

  return <>
    <header className="site-header">
      <BrandLockup subtitle="Student Support" onClick={() => go('home')}/>
      <div className="header-actions">
        <button type="button" className="btn-secondary" onClick={showMine}>My concerns</button>
        <button type="button" className="btn-primary" onClick={() => go('home')}>New concern</button>
      </div>
    </header>
    {page in STEPS && (
      <ol
        className="steps"
        data-dir={nav.dir}
        style={{'--step-progress': STEPS[page] / 4}}
      >
        {['Describe','Understand','Questions','Review','Track'].map((s, i) => {
          const active = i <= STEPS[page]
          const isNew = nav.dir === 'forward' && active && i > nav.prevStep
          const delay = isNew ? `${Math.max(1, i - nav.prevStep) * 160}ms` : '0ms'
          return (
            <li
              key={s}
              className={[active ? 'on' : '', isNew ? 'step-new' : ''].filter(Boolean).join(' ')}
              style={{'--step-delay': delay}}
            >
              <i>{i + 1}</i>
              <span>{s}</span>
            </li>
          )
        })}
      </ol>
    )}
    <div className={'layout' + (solo ? ' solo' : '')}>
      <main className={largeGap ? 'gap-lg' : ''}>
        <div key={page} className={'page-view page-' + nav.dir}>
        {page === 'home' && <>
          <h1 className="display-h1">Hi, what’s going on?</h1>
          <p>Write it your way. You don’t need to know which department handles it.</p>
          <textarea rows="5" aria-label="Your concern" maxLength="2000" value={form.text} onChange={e => type(e.target.value)}
            placeholder="My scholarship money hasn’t come yet and the exam fee is due Friday"/>
          <div className="row">
            <button type="button" className="btn-secondary" onClick={speak}>
              <img src={micIcon} alt="" width={18} height={18}/> Speak
            </button>
            <label className="btn btn-secondary">
              <img src={attachIcon} alt="" width={18} height={18}/> {form.file || 'Attach'}
              <input type="file" hidden onChange={e => set({file: e.target.files[0]?.name})}/>
            </label>
            <SelectField id="lang" aria-label="Voice language">
              <option value="en-IN">English</option>
              <option value="hi-IN">हिन्दी</option>
            </SelectField>
          </div>
          <p className="muted">Or pick a topic</p>
          <div className="row">
            {CATEGORIES.map(t => (
              <Chip key={t} selected={form.topic === t} onClick={() => set({topic: form.topic === t ? '' : t})}>{t}</Chip>
            ))}
          </div>
          {privacy}
          <button type="button" className="btn-primary btn-lg btn-full" onClick={start}>Continue</button>
          <div className="urgent-callout">
            <span>Unsafe, or need help right now?</span>
            <button type="button" className="btn-danger" onClick={() => go('crisis')}>Get help now</button>
          </div>
        </>}
        {page === 'found' && info && <>
          <Back to="home"/>
          <h1 className="display-h1">Here’s what we understood</h1>
          <div className="box">“{form.text || form.topic}”</div>
          <div className="box tint">
            <small className="small-label">We think this is about</small>
            <div className="row">
              <span className="tag">{info.category}</span>
              {info.also.map(a => <span className="chip static" key={a}>+ {a}</span>)}
            </div>
            <p>Goes to <b>{info.office}</b></p>
            <div className="row"><Level t={info}/><span>{info.why}</span></div>
            <div className="row">
              <label htmlFor="cat-select">Not right?</label>
              <SelectField id="cat-select" value={info.category} onChange={e => run(() => analyse(e.target.value))()}>
                {CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </SelectField>
            </div>
          </div>
          {!info.sensitive && (
            <div className="box">
              <b>This might solve it now</b>
              <p>{info.tip}</p>
              <div>
                <button type="button" className="btn-secondary" onClick={() => { set({text:'', topic:''}); go('solved') }}>This solved it</button>
              </div>
            </div>
          )}
          <button type="button" className="btn-primary btn-lg btn-full" onClick={() => go(hasQuestions ? 'ask' : 'review')}>Still need help</button>
        </>}
        {page === 'ask' && info && <>
          <Back to="found"/>
          <h1 className="display-h1">One quick question</h1>
          <p>So the office can act without coming back to you.</p>
          <b>{info.question}</b>
          <div className="row">
            {info.options.map(o => <Chip key={o} selected={detail === o} onClick={() => setDetail(o)}>{o}</Chip>)}
          </div>
          {info.category === 'Personal' && detail === 'For someone else' && (
            <div className="field-group">
              <label htmlFor="other-name">Other person’s name</label>
              <input
                id="other-name"
                maxLength="80"
                placeholder="Name of the other person"
                value={otherName}
                onChange={e => setOtherName(e.target.value)}
              />
            </div>
          )}
          <button type="button" className="btn-primary btn-lg btn-full" onClick={() => go('review')}>Continue</button>
          <div className="center-row">
            <button type="button" className="btn-link" onClick={() => { setDetail(''); setOtherName(''); go('review') }}>Skip for now</button>
          </div>
        </>}
        {page === 'review' && info && <>
          <Back to={hasQuestions ? 'ask' : 'found'}/>
          <h1 className="display-h1">Check before sending</h1>
          <div className="box summary-box">
            <small className="small-muted">Summary (you can edit)</small>
            <textarea rows="4" aria-label="Summary" value={summary} onChange={e => setSummary(e.target.value)}/>
            {detailText && <small className="small-muted">Detail: {detailText}</small>}
          </div>
          <div className="row">
            <span>Sent to <b>{info.office}</b></span>
            <button type="button" className="btn-link" onClick={() => go('found')}>Change</button>
          </div>
          <div className="row">
            <span>Urgency</span>
            <span className={'level ' + (raised && info.level < 2 ? 'High' : info.levelName)}>
              {raised && info.level < 2 ? ['Normal','High'][info.level] : info.levelName}
            </span>
            {info.level < 2 && !raised && <button type="button" className="btn-link" onClick={() => setRaised(true)}>Raise</button>}
          </div>
          <div className="seen-row">
            <img src={lockIcon} alt="" width={18} height={18}/>
            <span>Seen by {info.sensitive || info.category === 'Personal' ? 'the assigned confidential team only' : 'college support staff'}</span>
          </div>
          {privacy}
          <button type="button" className="btn-primary btn-lg btn-full" onClick={send()}>Send to {info.office}</button>
        </>}
        {page === 'track' && ticket && <>
          <div className="tick-wrap"><div className="tick">✓</div></div>
          <h1 className="display-h1 text-center">Sent to {ticket.office}</h1>
          <p className="text-center muted">Ticket #{ticket.code}</p>
          <div className="box track-tint">
            <small className="small-label">Reply expected by</small>
            <b>{when(ticket.due)}</b>
          </div>
          {ticket.levelName === 'Critical' && <p className="alert-inline">Do not wait for a reply. Call 112 or 14416 now.</p>}
          <ul className="time">
            {STATUS.map((s, i) => (
              <li
                key={s}
                className={[
                  i <= ticket.status ? 'on' : '',
                  i + 1 <= ticket.status ? 'line-on' : '',
                ].filter(Boolean).join(' ')}
              >
                <span className="time-track" aria-hidden="true">
                  <span className="time-line-top" />
                  <span className="time-dot" />
                  <span className="time-line-bottom" />
                </span>
                <span className="time-label">{s}</span>
              </li>
            ))}
          </ul>
          {ticket.escalated && <div className="box">Reply time passed. Marked for the Dean of Students.</div>}
          {ticket.status === 2 && (
            <button type="button" className="btn-primary btn-lg btn-full" onClick={run(async () => { await api(`/tickets/${ticket.token}/resolve`, {}); await open(ticket.token) })}>
              Yes, it is fixed
            </button>
          )}
          <button type="button" className="btn-secondary btn-full" onClick={run(() => open(ticket.token))}>Refresh status</button>
          <button type="button" className="btn-link btn-lg btn-full" onClick={showMine}>View my concerns</button>
        </>}
        {page === 'mine' && <Mine list={mine} open={t => run(() => open(t))()} create={() => go('home')} refresh={showMine}/>}
        {page === 'solved' && <>
          <h1 className="display-h1">Glad that helped</h1>
          <p>No ticket was created.</p>
          <button type="button" className="btn-primary btn-lg btn-full" onClick={() => go('home')}>Raise another concern</button>
        </>}
        {page === 'crisis' && <>
          <Back to="home"/>
          <div className="crisis-banner">
            <h1 className="display-h1">You’re not alone</h1>
            <p>Please reach a person now. If someone is nearby, tell them.</p>
          </div>
          <a className="btn btn-danger btn-lg btn-full" href="tel:">
            <img src={callIcon} alt="" width={18} height={18}/> Call the campus counsellor: add number
          </a>
          <div className="two">
            <a className="helpline-box" href="tel:14416"><b>14416</b><span>Tele-MANAS, free, 24×7</span></a>
            <a className="helpline-box" href="tel:112"><b>112</b><span>Police, fire, ambulance</span></a>
          </div>
          <p>You can also save your message for the counsellor. Saving does not call or alert anyone, so please phone first.</p>
          <button type="button" className="btn-primary btn-lg btn-full" onClick={send({summary: form.text || 'I need help', topic:'Personal', text: form.text + ' unsafe'})}>
            Save as Critical
          </button>
        </>}
        </div>
        {msg && <p className="alert-inline" role="alert">{msg}</p>}
      </main>
      {!solo && (
        <aside>
          <section>
            <h2>When will I get a reply?</h2>
            <div className="sla-row">
              <div className="sla-badge-col"><span className="level sla-badge-high">High</span></div>
              <div className="sla-text"><span>1 working day</span><small>A deadline is close or you are blocked</small></div>
            </div>
            <div className="sla-row">
              <div className="sla-badge-col"><span className="level sla-badge-normal">Normal</span></div>
              <div className="sla-text"><span>2 working days</span><small>Marks, attendance, Wi-Fi, hostel repairs</small></div>
            </div>
            <div className="sla-row">
              <div className="sla-badge-col"><span className="level">Low</span></div>
              <div className="sla-text"><span>5 working days</span><small>Suggestions and feedback</small></div>
            </div>
          </section>
          <section>
            <h2>We can help with</h2>
            <div className="row">
              {['Academic','Administrative','Financial','Technical','Personal'].map(c => <span className="chip static" key={c}>{c}</span>)}
            </div>
          </section>
          <section className="privacy-card">
            <h2>Your privacy</h2>
            <p>Personal and harassment concerns are hidden from general staff.</p>
            <p>Need someone now? Call <a href="tel:14416">14416</a> or <a href="tel:112">112</a>.</p>
          </section>
        </aside>
      )}
    </div>
    <footer className="site-footer">
      <div className="footer-left">
        <span className="brand-wordmark">BACKUP</span>
        <span className="brand-divider" aria-hidden="true" />
        <span className="flex-copy">Student support triage and routing</span>
      </div>
      <div className="footer-right flex-copy">
        <span>Emergency</span>
        <a href="tel:112">112</a>
        <span>· Tele-MANAS</span>
        <a href="tel:14416">14416</a>
      </div>
    </footer>
  </>
}

const NEXT = t => [`Waiting for ${t.office} to pick it up`, `${t.office} has it`, 'Work is in progress. Open to confirm once fixed', 'Closed'][t.status]

function Mine({list, open, create, refresh}) {
  const {shown, bar} = useFilter(list)
  return <>
    <div className="head">
      <div className="head-title">
        <h1 className="display-h1">My concerns</h1>
        <small className="small-muted flex-copy">{list.filter(pick.Open).length} open · {list.filter(pick.Resolved).length} resolved</small>
      </div>
      <div className="row">
        <button type="button" className="btn-secondary" onClick={refresh}>Refresh</button>
        <button type="button" className="btn-primary" onClick={create}>+ New concern</button>
      </div>
    </div>
    <div className="filters">
      <div className="filters-chips">
        {Object.keys(pick).map(k => (
          <Chip key={k} selected={bar.filter === k} onClick={() => bar.setFilter(k)}>
            {k} ({list.filter(pick[k]).length})
          </Chip>
        ))}
      </div>
      <input placeholder="Search tickets" aria-label="Search tickets" value={bar.search} onChange={e => bar.setSearch(e.target.value)}/>
    </div>
    <div className="cards">
      {shown.map(t => (
        <button type="button" className={'ticket-card edge-' + t.levelName} key={t.token} onClick={() => open(t.token)}>
          <div className="ticket-card-top">
            <span className="code">{t.code}</span>
            <Level t={t}/>
          </div>
          <h3>{t.office}</h3>
          <p className="clip">{t.summary}</p>
          <div className="bar">
            {STATUS.map((x, i) => <span key={x} title={x} className={i <= t.status ? 'on' : ''}/>)}
          </div>
          <b className="ticket-status">{STATUS[t.status]}</b>
          <small className="ticket-next">{NEXT(t)}</small>
          <div className="ticket-foot">
            <small>Reply by {when(t.due)}</small>
            <span className="action-hint">{t.escalated ? 'Overdue' : 'View ›'}</span>
          </div>
        </button>
      ))}
    </div>
    {!shown.length && <div className="empty">{list.length ? 'No concerns match this filter.' : 'You have not raised a concern yet.'}</div>}
  </>
}
