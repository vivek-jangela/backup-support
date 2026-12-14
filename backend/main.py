import os, re, secrets, sqlite3, time
from contextlib import closing
from datetime import datetime, timedelta
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

DB = os.path.join(os.path.dirname(__file__), "support.db")
ENV = os.path.join(os.path.dirname(__file__), ".env")  # never commit this file
if os.path.exists(ENV):
    for line in open(ENV, encoding="utf-8"):
        if "=" in line and not line.startswith("#"):
            os.environ.setdefault(*[x.strip() for x in line.split("=", 1)])

def password_for(var, user):
    value = os.getenv(var)
    if not value:  # no password in the code: make one and show it only in this terminal
        value = secrets.token_urlsafe(8)
        print(f"Temporary password for '{user}': {value}")
    return value

PASSWORDS = {"staff": password_for("STAFF_KEY", "staff"), "counsellor": password_for("COUNSELLOR_KEY", "counsellor")}
FAILS = []  # times of recent wrong sign-ins

# category: (office, keywords, help text, quick question, options)
CATS = {
 "Scholarship": ("Scholarship cell", r"scholarship|छात्रवृत्ति", "Check the scholarship portal. If a fee date is close, ask for a fee extension.", "Which scholarship?", ["Post-matric", "Merit", "Not sure"]),
 "Fees": ("Accounts office", r"\bfees?\b|payment|refund|फीस", "You can ask the Accounts office for more time to pay. Take your fee slip.", "Which payment?", ["Tuition", "Exam form", "Other"]),
 "Exams": ("Exam cell", r"exam|marks|result|admit card|backlog", "Admit card and revaluation dates are on the exam notice board.", "Which exam?", ["Mid-sem", "End-sem", "Backlog"]),
 "Academic": ("Academic office", r"attendance|class\b|teacher|faculty|assignment|course|padhai", "Your class mentor can often fix attendance entries.", "Which year?", ["1st", "2nd", "3rd", "4th"]),
 "Hostel": ("Hostel warden", r"hostel|\broom\b|\bmess\b|warden", "Room repairs can be noted in the hostel register.", "Which hostel?", ["Boys", "Girls"]),
 "Technical": ("IT help desk", r"wi-?fi|login|password|portal|internet|server", "Try Forgot password, then clear your browser cache.", "Which system?", ["Wi-Fi", "Portal", "Email"]),
 "Administrative": ("Student services", r"certificate|id card|document|bonafide|bus\b", "Student services issues bonafide certificates on request.", "", []),
 "Personal": ("Counselling team", r"stress|anxious|lonely|\bsad\b|friend|worried|pareshan|tension", "You can talk to a counsellor privately. No diagnosis is needed.", "Who is this concern for?", ["For me", "For someone else"]),
 "Other": ("Help desk", r"$^", "The help desk will pick the right office.", "", []),
}
DANGER = r"suicid|kill (myself|me|him|her)|end my life|want to die|self.?harm|hurt (myself|me)|assault|in danger|not safe|unsafe|marna chahta|mar jana|jaan de|आत्महत्या|मरना"
SENSITIVE = r"harass|\bragg?ing\b|discriminat|abuse|bully"
LEVELS = ["Low", "Normal", "High", "Critical"]

def has(p, t): return re.search(p, t, re.I) is not None

def triage(text, topic=""):
    hits = [k for k, v in CATS.items() if has(v[1], text)]
    cat = topic if topic in CATS else (hits[0] if hits else "Other")
    if not topic and cat == "Hostel" and "Technical" in hits: cat = "Technical"  # hostel Wi-Fi goes to IT
    level, why = 1, "A regular request"
    if has(r"suggest|feedback", text): level, why = 0, "A suggestion"
    if has(r"today|tomorrow|friday|monday|deadline|last date|\bdue\b|urgent|\bkal\b|\baaj\b|blocked", text): level, why = 2, "A deadline or blocker is mentioned"
    sensitive, crisis = has(SENSITIVE, text), has(DANGER, text)
    if sensitive: level, why = max(level, 2), "Handled confidentially"
    if crisis: level, why = 3, "Someone may be in danger"
    office, _, tip, question, options = CATS[cat]
    if sensitive: office = "Anti-ragging / complaints committee"
    if crisis: office = "On-duty counsellor"
    return dict(category=cat, also=[h for h in hits if h != cat], office=office, level=level, levelName=LEVELS[level], why=why, sensitive=sensitive, crisis=crisis, tip=tip, question=question, options=options)

def query(sql, args=()):
    with closing(sqlite3.connect(DB)) as con:
        con.row_factory = sqlite3.Row
        with con:
            return [dict(r) for r in con.execute(sql, args)]

query("""CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY, token TEXT UNIQUE, name TEXT, summary TEXT,
 category TEXT, office TEXT, level INTEGER, hidden INTEGER, status INTEGER DEFAULT 0, created TEXT, due TEXT)""")

def due_date(level):
    t = datetime.now()
    if level == 3: return t + timedelta(minutes=15)
    days = [5, 2, 1][level]
    while days:
        t += timedelta(days=1)
        if t.weekday() < 5: days -= 1
    return t.replace(hour=17, minute=0)

def view(r):
    r["code"] = f"BK-{100 + r['id']}"
    r["levelName"] = LEVELS[r["level"]]
    r["escalated"] = r["status"] < 2 and datetime.now() > datetime.fromisoformat(r["due"])
    return r

class Draft(BaseModel):
    text: str = Field(max_length=2000)
    topic: str = ""

class Ticket(Draft):
    summary: str = Field("", max_length=2500)
    name: str = Field("", max_length=80)
    private: bool = False
    raise_level: bool = False

app = FastAPI()

@app.post("/api/analyse")
def analyse(d: Draft): return triage(d.text, d.topic)

@app.post("/api/tickets")
def create(t: Ticket):
    summary = t.summary.strip() or t.text.strip() or "Help requested"
    a = triage(f"{t.text} {summary}", t.topic)  # server decides, not the browser
    level = max(a["level"], min(a["level"] + 1, 2)) if t.raise_level else a["level"]
    token = secrets.token_urlsafe(16)
    query("INSERT INTO tickets(token,name,summary,category,office,level,hidden,created,due) VALUES(?,?,?,?,?,?,?,?,?)",
          (token, "" if t.private else t.name, summary, a["category"], a["office"], level,
           a["sensitive"] or a["crisis"] or a["category"] == "Personal", datetime.now().isoformat(), due_date(level).isoformat()))
    return {"token": token}

def one(token):
    rows = query("SELECT * FROM tickets WHERE token=?", (token,))
    if not rows: raise HTTPException(404, "Ticket not found")
    return view(rows[0])

@app.get("/api/tickets/{token}")
def track(token: str): return one(token)

@app.post("/api/tickets/{token}/resolve")
def resolve(token: str):
    if one(token)["status"] != 2: raise HTTPException(409, "Work has not started yet")
    query("UPDATE tickets SET status=3 WHERE token=?", (token,))
    return one(token)

def role(user, password):
    user = user.strip().lower()
    FAILS[:] = [t for t in FAILS if time.time() - t < 60]
    if len(FAILS) >= 5: raise HTTPException(429, "Too many wrong attempts. Wait a minute.")
    expected = PASSWORDS.get(user)
    if expected and secrets.compare_digest(password.encode(), expected.encode()): return user
    FAILS.append(time.time())
    raise HTTPException(401, "Wrong username or password")

@app.get("/api/staff/tickets")
def all_tickets(x_user: str = Header(""), x_key: str = Header("")):
    who, out = role(x_user, x_key), []
    for r in query("SELECT * FROM tickets ORDER BY level DESC, id DESC"):
        r = view(r); del r["token"]
        if r["hidden"] and who != "counsellor": r.update(summary="Confidential", name="")
        out.append(r)
    return out

@app.post("/api/staff/tickets/{tid}/advance")
def advance(tid: int, x_user: str = Header(""), x_key: str = Header("")):
    who = role(x_user, x_key)
    query("UPDATE tickets SET status=status+1 WHERE id=? AND status<2 AND (hidden=0 OR ?)", (tid, who == "counsellor"))
    return {"ok": True}
