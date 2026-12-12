import {useEffect, useState} from 'react'
import {api, when, STATUS, pick, useFilter, Level} from './shared.jsx'

const DANGER = /suicid|kill (myself|me|him|her)|end my life|want to die|self.?harm|hurt (myself|me)|assault|in danger|not safe|unsafe|marna chahta|mar jana|jaan de|आत्महत्या|मरना/i
const STEPS = {home:0, found:1, ask:2, review:3, track:4}
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }

export default function App() {
  const [page, setPage] = useState('home')
  const [form, setForm] = useState(() => ({text: load('draft', ''), topic:'', name:'', private:false}))
  const [info, setInfo] = useState(null)
  const [detail, setDetail] = useState('')
  const [summary, setSummary] = useState('')
  const [ticket, setTicket] = useState(null)
  const [mine, setMine] = useState([])
  const [msg, setMsg] = useState('')
  const [raised, setRaised] = useState(false)
  const set = patch => setForm(f => ({...f, ...patch}))
  const go = p => { setMsg(''); setPage(p); window.scrollTo(0, 0) }
  const run = fn => async () => { try { setMsg(''); await fn() } catch (e) { setMsg(e.message) } }
  useEffect(() => localStorage.setItem('draft', JSON.stringify(form.text)), [form.text])

  const type = text => {
    if (DANGER.test(text) && !DANGER.test(form.text)) go('crisis')
    set({text})
  }
  const analyse = async (topic = form.topic) => {
    const a = await api('/analyse', {text: form.text, topic})
    set({topic}); setInfo(a); setDetail(''); setRaised(false); setSummary(form.text)
    go(a.crisis ? 'crisis' : 'found')
  }
  const start = run(async () => {
    if (!form.text.trim() && !form.topic) return setMsg('Write a line about the problem, or pick a topic.')
    await analyse()
  })
  const open = async token => { setTicket({...await api('/tickets/' + token), token}); go('track') }
  const send = extra => run(async () => {
    const {token} = await api('/tickets', {...form, summary: summary + (detail && ` (${detail})`), raise_level: raised, ...extra})
    localStorage.setItem('tokens', JSON.stringify([token, ...load('tokens', [])]))
    setForm({text:'', topic:'', name:'', private:false}); setSummary(''); setDetail('')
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

  const Back = ({to}) => <button className="link" onClick={() => go(to)}>‹ Back</button>
  const privacy = <>
    <label className="switch"><span><b>Keep my name private</b><small>Staff see the issue, not who sent it</small></span>
      <input type="checkbox" checked={form.private} onChange={e => set({private: e.target.checked})}/></label>
    {!form.private && <input placeholder="Your name (optional)" aria-label="Your name" value={form.name} onChange={e => set({name: e.target.value})}/>}
  </>

  return <>
    <header><b>BACKUP</b>
      <button onClick={() => go('home')}>New concern</button>
      <button onClick={showMine}>My concerns</button>
    </header>
    {page in STEPS && <ol className="steps">{['Describe','Understand','Questions','Review','Track'].map((s, i) =>
      <li key={s} className={i <= STEPS[page] ? 'on' : ''}><i>{i + 1}</i>{s}</li>)}</ol>}
    <div className={'layout' + (['mine','crisis'].includes(page) ? ' solo' : '')}>
    <main>
      {page === 'home' && <>
        <div className="urgent"><span>Unsafe, or need help right now?</span><button className="red" onClick={() => go('crisis')}>Get help now</button></div>
        <h1>Hi, what’s going on?</h1>
        <p>Write it your way. You don’t need to know which department handles it.</p>
        <textarea rows="5" aria-label="Your concern" maxLength="2000" value={form.text} onChange={e => type(e.target.value)}
          placeholder="My scholarship money hasn’t come yet and the exam fee is due Friday"/>
        <div className="row"><button onClick={speak}>🎤 Speak</button>
          <label className="btn">📎 {form.file || 'Attach'}<input type="file" hidden onChange={e => set({file: e.target.files[0]?.name})}/></label>
          <select id="lang" aria-label="Voice language"><option value="en-IN">English</option><option value="hi-IN">हिन्दी</option></select></div>
        <p className="muted">Or pick a topic</p>
        <div className="row">{['Fees','Exams','Hostel','Technical','Other'].map(t =>
          <button key={t} className={'chip' + (form.topic === t ? ' sel' : '')} onClick={() => set({topic: form.topic === t ? '' : t})}>{t}</button>)}</div>
        {privacy}
        <button className="main" onClick={start}>Continue</button>
      </>}
      {page === 'found' && info && <>
        <Back to="home"/><h1>Here’s what we understood</h1>
        <div className="box">“{form.text || form.topic}”</div>
        <div className="box tint"><small>We think this is about</small>
          <div className="row"><span className="tag">{info.category}</span>{info.also.map(a => <span className="chip" key={a}>+ {a}</span>)}</div>
          <p>Goes to <b>{info.office}</b></p><p><span className={'level ' + info.levelName}>{info.levelName}</span> {info.why}</p>
          <label>Not right? <select value={info.category} onChange={e => run(() => analyse(e.target.value))()}>
            {['Scholarship','Fees','Exams','Academic','Hostel','Technical','Administrative','Personal','Other'].map(c => <option key={c}>{c}</option>)}</select></label>
        </div>
        {!info.sensitive && <div className="box"><b>This might solve it now</b><p>{info.tip}</p>
          <button onClick={() => { set({text:'', topic:''}); go('solved') }}>This solved it</button></div>}
        <button className="main" onClick={() => go(info.question && !info.sensitive ? 'ask' : 'review')}>Still need help</button>
      </>}
      {page === 'ask' && <>
        <Back to="found"/><h1>One quick question</h1><p>So the office can act without coming back to you.</p>
        <b>{info.question}</b>
        <div className="row">{info.options.map(o => <button key={o} className={'chip' + (detail === o ? ' sel' : '')} onClick={() => setDetail(o)}>{o}</button>)}</div>
        <button className="main" onClick={() => go('review')}>Continue</button>
        <button className="link center" onClick={() => { setDetail(''); go('review') }}>Skip for now</button>
      </>}
      {page === 'review' && <>
        <Back to="found"/><h1>Check before sending</h1>
        <div className="box"><small>Summary (you can edit)</small><textarea rows="4" aria-label="Summary" value={summary} onChange={e => setSummary(e.target.value)}/>{detail && <small>Detail: {detail}</small>}</div>
        <p>Sent to <b>{info.office}</b> <button className="link" onClick={() => go('found')}>Change</button></p>
        <p>Urgency <span className={'level ' + (raised && info.level < 2 ? 'High' : info.levelName)}>{raised && info.level < 2 ? ['Normal','High'][info.level] : info.levelName}</span>
          {info.level < 2 && !raised && <button className="link" onClick={() => setRaised(true)}>Raise</button>}</p>
        <p>🔒 Seen by {info.sensitive || info.category === 'Personal' ? 'the assigned confidential team only' : 'college support staff'}</p>
        {privacy}
        <button className="main" onClick={send()}>Send to {info.office}</button>
      </>}
      {page === 'track' && ticket && <>
        <div className="tick">✓</div><h1 className="center">Sent to {ticket.office}</h1><p className="center muted">Ticket #{ticket.code}</p>
        <div className="box tint"><small>Reply expected by</small><br/><b>{when(ticket.due)}</b></div>
        {ticket.levelName === 'Critical' && <p className="urgent">Do not wait for a reply. Call 112 or 14416 now.</p>}
        <ul className="time">{STATUS.map((s, i) => <li key={s} className={i <= ticket.status ? 'on' : ''}>{s}</li>)}</ul>
        {ticket.escalated && <div className="box">Reply time passed. Marked for the Dean of Students.</div>}
        {ticket.status === 2 && <button className="main" onClick={run(async () => { await api(`/tickets/${ticket.token}/resolve`, {}); await open(ticket.token) })}>Yes, it is fixed</button>}
        <button onClick={run(() => open(ticket.token))}>Refresh status</button>
        <button className="main" onClick={showMine}>View my concerns</button>
      </>}
      {page === 'mine' && <Mine list={mine} open={t => run(() => open(t))()} create={() => go('home')} refresh={showMine}/>}
      {page === 'solved' && <><h1>Glad that helped</h1><p>No ticket was created.</p><button className="main" onClick={() => go('home')}>Raise another concern</button></>}
      {page === 'crisis' && <>
        <Back to="home"/>
        <div className="urgent col"><h1>You’re not alone</h1><p>Please reach a person now. If someone is nearby, tell them.</p></div>
        <a className="call" href="tel:">📞 Call the campus counsellor: add number</a>
        <div className="two"><a className="box" href="tel:14416"><b>14416</b><br/>Tele-MANAS, free, 24×7</a><a className="box" href="tel:112"><b>112</b><br/>Police, fire, ambulance</a></div>
        <p>You can also save your message for the counsellor. Saving does not call or alert anyone, so please phone first.</p>
        <button className="main" onClick={send({summary: form.text || 'I need help', topic:'Personal', text: form.text + ' unsafe'})}>Save as Critical</button>
      </>}
      {msg && <p className="urgent" role="alert">{msg}</p>}
    </main>
    {!['mine','crisis'].includes(page) && <aside>
      <section><h2>When will I get a reply?</h2>
        <p><span className="level High">High</span> 1 working day<small>A deadline is close or you are blocked</small></p>
        <p><span className="level">Normal</span> 2 working days<small>Marks, attendance, Wi-Fi, hostel repairs</small></p>
        <p><span className="level">Low</span> 5 working days<small>Suggestions and feedback</small></p></section>
      <section><h2>We can help with</h2>
        <div className="row">{['Academic','Administrative','Financial','Technical','Personal'].map(c => <span className="chip" key={c}>{c}</span>)}</div></section>
      <section className="navy"><h2>Your privacy</h2><p>Personal and harassment concerns are hidden from general staff.</p>
        <p>Need someone now? Call <a href="tel:14416">14416</a> or <a href="tel:112">112</a>.</p></section>
    </aside>}
    </div>
    <footer><span><b>BACKUP</b> Student support triage and routing</span><span>Emergency <a href="tel:112">112</a> · Tele-MANAS <a href="tel:14416">14416</a></span></footer>
  </>
}

const NEXT = t => [`Waiting for ${t.office} to pick it up`, `${t.office} has it`, 'Work is in progress. Open to confirm once fixed', 'Closed'][t.status]

function Mine({list, open, create, refresh}) {
  const {shown, bar} = useFilter(list)
  return <>
    <div className="head"><div><h1>My concerns</h1><small>{list.filter(pick.Open).length} open · {list.filter(pick.Resolved).length} resolved</small></div>
      <div className="row"><button onClick={refresh}>Refresh</button><button className="primary" onClick={create}>+ New concern</button></div></div>
    <div className="filters"><div>{Object.keys(pick).map(k => <button key={k} className={'chip' + (bar.filter === k ? ' sel' : '')} onClick={() => bar.setFilter(k)}>{k} <b>{list.filter(pick[k]).length}</b></button>)}</div>
      <input placeholder="Search tickets" aria-label="Search tickets" value={bar.search} onChange={e => bar.setSearch(e.target.value)}/></div>
    <div className="cards">{shown.map(t => <button className={'box item edge-' + t.levelName} key={t.token} onClick={() => open(t.token)}>
      <div className="head"><small>{t.code}</small><Level t={t}/></div>
      <h3>{t.office}</h3><p className="clip">{t.summary}</p>
      <div className="bar">{STATUS.map((x, i) => <span key={x} title={x} className={i <= t.status ? 'on' : ''}/>)}</div>
      <b>{STATUS[t.status]}</b><small className="next">{NEXT(t)}</small>
      <div className="foot"><small>Reply by {when(t.due)}</small>{t.escalated ? <small className="late">Overdue</small> : <span>View ›</span>}</div>
    </button>)}</div>
    {!shown.length && <div className="empty">{list.length ? 'No concerns match this filter.' : 'You have not raised a concern yet.'}</div>}
  </>
}
