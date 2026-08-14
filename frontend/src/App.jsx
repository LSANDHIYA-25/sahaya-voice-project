import { useEffect, useRef, useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";

const LANGUAGE_MODES = [
  { value: "auto", label: "Auto-detect" },
  { value: "ta", label: "Tamil" },
  { value: "en", label: "English" },
  { value: "tanglish", label: "Tanglish" },
];

const PROCESSING_MESSAGES = [
  "Cleaning up background noise…",
  "Transcribing speech…",
  "Correcting grammar…",
  "Translating to English…",
];

function StepDot({ state }) {
  // state: "pending" | "active" | "done"
  return <span className={`step-dot step-dot--${state}`} />;
}

export default function App() {
  const [languageMode, setLanguageMode] = useState("auto");
  const [duration, setDuration] = useState(6);
  const [stage, setStage] = useState("idle"); // idle | recording | processing | done | error
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [processingMsgIndex, setProcessingMsgIndex] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const [ttsText, setTtsText] = useState("");
  const [ttsLanguage, setTtsLanguage] = useState("english");
  const [ttsAudioUrl, setTtsAudioUrl] = useState("");
  const [ttsBusy, setTtsBusy] = useState(false);
  const [ttsError, setTtsError] = useState("");

  const recordTimerRef = useRef(null);
  const processingTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      clearInterval(recordTimerRef.current);
      clearInterval(processingTimerRef.current);
    };
  }, []);

  async function handleRecord() {
    setError("");
    setResult(null);
    setStage("recording");
    setSecondsLeft(duration);

    recordTimerRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(recordTimerRef.current);
          return 0;
        }
        return s - 1;
      });
    }, 1000);

    // Once the recording window elapses, move into "processing" while we
    // wait on the actual HTTP response (noise reduction + STT + correction
    // + translation all happen server-side).
    const processingStart = window.setTimeout(() => {
      setStage("processing");
      setProcessingMsgIndex(0);
      processingTimerRef.current = setInterval(() => {
        setProcessingMsgIndex((i) => (i + 1) % PROCESSING_MESSAGES.length);
      }, 1400);
    }, duration * 1000);

    try {
      const form = new FormData();
      form.append("language_mode", languageMode);
      form.append("duration", String(duration));

      const res = await fetch(`${API_BASE}/speech-to-text`, {
        method: "POST",
        body: form,
      });

      if (!res.ok) {
        throw new Error(`Server responded ${res.status}`);
      }
      const data = await res.json();
      setResult(data);
      setStage("done");
    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? `Can't reach the backend at ${API_BASE}. Is it running?`
          : err.message
      );
      setStage("error");
    } finally {
      clearTimeout(processingStart);
      clearInterval(recordTimerRef.current);
      clearInterval(processingTimerRef.current);
    }
  }

  function reset() {
    setStage("idle");
    setResult(null);
    setError("");
  }

  async function speak(text, language = "english") {
    if (!text || !text.trim()) return;
    setTtsBusy(true);
    setTtsError("");
    setTtsAudioUrl("");
    try {
      const form = new FormData();
      form.append("text", text);
      form.append("language", language);
      const res = await fetch(`${API_BASE}/text-to-speech`, {
        method: "POST",
        body: form,
      });
      if (!res.ok) throw new Error(`Server responded ${res.status}`);
      const data = await res.json();
      if (data.audio_url) {
        setTtsAudioUrl(`${API_BASE}${data.audio_url}?t=${Date.now()}`);
      }
    } catch (err) {
      setTtsError(
        err.message === "Failed to fetch"
          ? `Can't reach the backend at ${API_BASE}. Is it running?`
          : err.message
      );
    } finally {
      setTtsBusy(false);
    }
  }

  const recordStepState =
    stage === "idle" ? "pending" : stage === "recording" ? "active" : "done";
  const processStepState =
    stage === "idle" || stage === "recording"
      ? "pending"
      : stage === "processing"
      ? "active"
      : "done";
  const resultStepState = stage === "done" ? "done" : "pending";

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand__mark">ச</span>
          <div className="brand__text">
            <span className="brand__eyebrow">voice → text → voice pipeline</span>
            <h1>Sahaya Console</h1>
          </div>
        </div>
        <div className="topbar__endpoint">
          <StepDot state={stage === "error" ? "pending" : "done"} />
          <code>{API_BASE}</code>
        </div>
      </header>

      <main className="layout">
        {/* LEFT: recorder */}
        <section className="panel recorder-panel">
          <h2 className="panel__title">Speak a complaint</h2>
          <p className="panel__hint">
            Recording happens on the server's microphone for the duration
            you set below — speak as soon as the ring starts pulsing.
          </p>

          <div className="controls-row">
            <label className="field">
              <span>Language</span>
              <select
                value={languageMode}
                onChange={(e) => setLanguageMode(e.target.value)}
                disabled={stage === "recording" || stage === "processing"}
              >
                {LANGUAGE_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Duration</span>
              <select
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                disabled={stage === "recording" || stage === "processing"}
              >
                {[4, 6, 8, 10, 15].map((d) => (
                  <option key={d} value={d}>
                    {d}s
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mic-stage">
            <button
              className={`mic-button mic-button--${stage}`}
              onClick={handleRecord}
              disabled={stage === "recording" || stage === "processing"}
              aria-label="Start recording"
            >
              <span className="mic-button__ring mic-button__ring--1" />
              <span className="mic-button__ring mic-button__ring--2" />
              <span className="mic-button__glyph">
                {stage === "recording"
                  ? secondsLeft
                  : stage === "processing"
                  ? "…"
                  : "●"}
              </span>
            </button>
            <p className="mic-caption">
              {stage === "idle" && "Tap to record"}
              {stage === "recording" && "Listening — speak now"}
              {stage === "processing" &&
                PROCESSING_MESSAGES[processingMsgIndex]}
              {stage === "done" && "Done — see the transcript"}
              {stage === "error" && "Something went wrong"}
            </p>
          </div>

          <ol className="stepper">
            <li className="stepper__item">
              <StepDot state={recordStepState} />
              <span>Record</span>
            </li>
            <li className="stepper__item">
              <StepDot state={processStepState} />
              <span>Clean · Transcribe · Correct · Translate</span>
            </li>
            <li className="stepper__item">
              <StepDot state={resultStepState} />
              <span>Result</span>
            </li>
          </ol>

          {stage === "error" && (
            <div className="error-box">
              <strong>Request failed.</strong>
              <span>{error}</span>
              <button className="link-button" onClick={reset}>
                Try again
              </button>
            </div>
          )}
        </section>

        {/* RIGHT: transcript results */}
        <section className="panel results-panel">
          <h2 className="panel__title">Transcript pipeline</h2>

          {!result && (
            <div className="empty-state">
              <p>
                Nothing here yet. Record a message on the left — the raw
                transcript, grammar-corrected version, and English
                translation will each land here as their own card.
              </p>
            </div>
          )}

          {result && (
            <div className="result-grid">
              <TranscriptCard
                label="Detected language"
                value={`${result.detected_language}`}
                mono={false}
                meta
              />
              {typeof result.confidence === "number" && (
                <ConfidenceBadge
                  languageConfidence={result.confidence}
                  stats={result.confidence_stats}
                />
              )}
              <TranscriptCard
                label="Raw transcript"
                value={result.raw_transcript}
                onSpeak={() => speak(result.raw_transcript, "tamil")}
              />
              <TranscriptCard
                label="AI-corrected"
                value={result.corrected_transcript}
                onSpeak={() => speak(result.corrected_transcript, "tamil")}
              />
              <TranscriptCard
                label="English translation"
                value={result.english_translation}
                onSpeak={() => speak(result.english_translation, "english")}
              />
            </div>
          )}
        </section>
      </main>

      {/* Bottom: TTS composer, independent of the recorder flow */}
      <section className="panel composer-panel">
        <h2 className="panel__title">Speak text back</h2>
        <p className="panel__hint">
          Type anything and send it to the text-to-speech engine directly —
          useful for testing responses without recording first.
        </p>
        <div className="composer">
          <textarea
            value={ttsText}
            onChange={(e) => setTtsText(e.target.value)}
            placeholder="Type a reply to read aloud…"
            rows={3}
          />
          <div className="composer__controls">
            <select
              value={ttsLanguage}
              onChange={(e) => setTtsLanguage(e.target.value)}
            >
              <option value="english">English</option>
              <option value="tamil">Tamil</option>
              <option value="tanglish">Tanglish</option>
            </select>
            <button
              className="primary-button"
              onClick={() => speak(ttsText, ttsLanguage)}
              disabled={ttsBusy || !ttsText.trim()}
            >
              {ttsBusy ? "Sending…" : "Speak"}
            </button>
          </div>
          {ttsAudioUrl && (
            <audio className="composer__audio" controls src={ttsAudioUrl} />
          )}
          {ttsError && <p className="tts-error">{ttsError}</p>}
        </div>
      </section>

      <footer className="footer">
        <span>
          Backend expects <code>POST /speech-to-text</code> and{" "}
          <code>POST /text-to-speech</code> on {API_BASE}.
        </span>
      </footer>
    </div>
  );
}

function ConfidenceBadge({ languageConfidence, stats }) {
  const pct = Math.round(languageConfidence * 100);
  const level = pct >= 80 ? "high" : pct >= 55 ? "medium" : "low";
  return (
    <div className={`confidence-badge confidence-badge--${level}`}>
      <span className="confidence-badge__label">Confidence how well I heard you</span>
      <span className="confidence-badge__value">{pct}%</span>
      {stats && (
        <span className="confidence-badge__detail">
          speech clarity {Math.round((1 - stats.no_speech_prob) * 100)}%
        </span>
      )}
    </div>
  );
}

function TranscriptCard({ label, value, onSpeak, mono = true, meta = false }) {
  return (
    <div className={`transcript-card ${meta ? "transcript-card--meta" : ""}`}>
      <div className="transcript-card__head">
        <span className="transcript-card__label">{label}</span>
        {onSpeak && (
          <button className="icon-button" onClick={onSpeak} title="Speak this">
            ▶
          </button>
        )}
      </div>
      <p className={mono ? "transcript-card__value mono" : "transcript-card__value"}>
        {value || <span className="muted">— empty —</span>}
      </p>
    </div>
  );
}