# Sahaya Voice Support — Local Demo

Two pieces, run separately:

```
backend/    FastAPI service (Whisper STT, noise reduction, Groq grammar
            correction, gTTS text-to-speech) — your existing pipeline,
            reorganized into an `app/` package plus CORS + static audio.
frontend/   React (Vite) console with a mic-style recorder, a live
            pipeline stepper, transcript cards, and a text-to-speech composer.
```

## 1. Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env            # then fill in real ANTHROPIC_API_KEY / GROQ_API_KEY
uvicorn main:app --reload --port 8000
```

Runs at `http://127.0.0.1:8000`. Endpoints unchanged: `POST /speech-to-text`,
`POST /text-to-speech`, both `Form`-encoded as before.

**Note on recording:** `record_audio()` still uses `sounddevice` to record
from whatever microphone is attached to the machine *running the backend* —
not the browser's microphone. That's fine for a local demo where backend
and frontend run on the same machine. For a real deployment you'd want the
browser to capture audio (`MediaRecorder`) and upload it, which needs a new
endpoint accepting a file — happy to add that next if you want real
client-side mic capture instead.

**Note on playback:** `speak_text()` also plays audio through the server's
own speakers via `pygame`, and blocks until playback finishes. The frontend
also gets a `/audio/response.mp3` URL back and plays it in-browser — so
today you'll hear it twice (once on the server, once in the browser) and
the API call will hang for the length of the clip. Worth trimming the
server-side playback if that's not what you want for the demo.

## 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env            # VITE_API_BASE, defaults to http://127.0.0.1:8000
npm run dev
```

Runs at `http://localhost:5173`. Open it, pick a language + duration, tap
the mic button, and speak — it POSTs to `/speech-to-text` and renders the
raw transcript, AI-corrected transcript, and English translation as
separate cards, each with a "speak this" button. The bottom panel sends
arbitrary text to `/text-to-speech` directly.

## Known gaps to flag

- API keys you uploaded in `_env` were plaintext in this chat — rotate them.
- No streaming progress from the backend; the frontend's "processing" step
  is a best-effort animation, not real pipeline telemetry.
- No session/history — each recording is a one-shot request, matching the
  current backend (no conversation state yet).
