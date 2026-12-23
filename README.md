# Hiatus

Hiatus reads the abstracts on a research topic, compares what the papers claim, and proposes open questions. It then searches again for each question, to see whether someone has already answered it.

Live site: https://hiatus-three.vercel.app

## How a scan works

| Stage | What happens | File |
| --- | --- | --- |
| Search | Queries OpenAlex, arXiv and Semantic Scholar at the same time and removes duplicates | `backend/agents/search_agent.py` |
| Read | Pulls specific claims from each abstract. A quote is kept only if it appears in the abstract | `backend/agents/reader_agent.py` |
| Compare | Finds papers that report different results for the same outcome | `backend/agents/analyst_agent.py` |
| Propose | Writes open questions. Each must cite papers from the scan | `backend/agents/gap_synthesizer.py` |
| Check | Searches for work that already answers each question, then labels it open, partly studied or studied | `backend/agents/checker_agent.py` |

The server streams an event as each stage finishes, so the progress on screen is real. A scan takes about 15 to 35 seconds.

## Run it

Backend, with Python 3.11 or later:

```bash
cd backend
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Frontend, with Node 20 or later:

```bash
cd frontend
npm install
npm run dev
```

### `backend/.env`

| Name | Needed | Purpose |
| --- | --- | --- |
| `GROQ_API_KEY` | Yes | Language model. `GROQ_API_KEY_2` and `GROQ_API_KEY_3` are used when the first is rate limited |
| `GROQ_MODEL`, `GROQ_FALLBACK_MODEL` | No | Default to `openai/gpt-oss-120b` and `openai/gpt-oss-20b` |
| `OPENALEX_API_KEY`, `SEMANTIC_SCHOLAR_API_KEY` | No | Higher search limits |
| `FRONTEND_URL` | In production | Address of the site, if it is not the default. Other origins are refused |

### `frontend/.env.local`

| Name | Needed | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | Yes | Address of the backend, such as `http://localhost:8000` |
| `NEXT_PUBLIC_FIREBASE_*` | No | Accounts and synced libraries. Without them, scans are saved in the browser |

## Deploy

Deploy the backend first. The site needs its `/analyze/stream` route, which older versions do not have.

Then publish `firestore.rules`, so people can read only their own scans:

```bash
firebase deploy --only firestore:rules
```

## Test

```bash
cd backend && pip install -r requirements-dev.txt && pytest tests
cd frontend && npx tsc --noEmit && npm run lint && npm run build
```

The backend tests use fake papers and a fake model, so they need no keys.
