# BACKUP: Student Support Triage and Routing
Students describe a problem in their own words; the app suggests the office, urgency and reply time, then tracks it.

**Stack:** React (Vite), FastAPI, SQLite.

## Run (two terminals)
    cd backend
    pip install -r requirements.txt
    uvicorn main:app --reload

    cd frontend
    npm install
    npm run dev
Student site: http://localhost:5173
Staff desk (only you): http://localhost:5173/staff.html

Staff area is locked until you set your own keys before starting the backend:

    export STAFF_KEY="your-long-secret"
    export COUNSELLOR_KEY="another-long-secret"

Staff APIs only answer requests from your own computer (`STAFF_LOCAL_ONLY=1`, default).
Deploy only `npm run build` (student site). Never deploy `dist-staff`; `npm run build:staff` is for you.

## Limits (prototype)
- Triage uses keyword rules, not a trained AI model, and can miss things.
- No login, SMS, email or live alerts. Attachments keep only the file name on screen.
- Escalation is shown when a ticket is overdue; nobody is notified.
- Add your campus counsellor number in `frontend/src/App.jsx` before real use.
