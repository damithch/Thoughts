"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

// Speak a thought on the web, following the phone app: record in the browser, send the audio to
// the server (which passes it to Gemini and keeps nothing), review the draft, then save. The
// recording stays in the browser until the draft comes back, so a failed upload can be retried.

const MAX_MS = 10 * 60 * 1000;
const WARN_MS = MAX_MS - 60 * 1000;
// Low bitrate keeps 10 minutes well under the server's upload limit.
const BITS_PER_SECOND = 32_000;

type TaskDraft = { title: string; date: string | null; priority: "low" | "medium" | "high" };
type Draft = {
  thought: {
    title: string;
    category: string;
    emotions: string[];
    lifeArea: string;
    trigger: string;
    mood: number;
    tags: string[];
    summary: string;
    body: string;
    linkedBookIdeaId: number | null;
    insightReflection: string;
  };
  tasks: TaskDraft[];
  worries: string[];
  sessionNotes: string[];
};
type Capture = { transcript: string; draft: Draft; worryParking: { thinkingTime: string | null } | null };
type Phase = "idle" | "recording" | "paused" | "sending" | "review" | "saving" | "saved";

function pickMimeType() {
  if (typeof MediaRecorder === "undefined") return null;
  const options = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  return options.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

function formatElapsed(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function blobToBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(data.error || "Something went wrong. Try again.");
  return data as T;
}

export function VoiceClient() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [capture, setCapture] = useState<Capture | null>(null);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");
  const [mood, setMood] = useState(5);
  const [keepTasks, setKeepTasks] = useState<boolean[]>([]);
  const [keepWorries, setKeepWorries] = useState<boolean[]>([]);
  const [keepNotes, setKeepNotes] = useState<boolean[]>([]);
  const [savedLine, setSavedLine] = useState("");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const frameRef = useRef<number | null>(null);
  const tickRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const carriedRef = useRef(0);
  const blobRef = useRef<{ blob: Blob; mimeType: string; durationMs: number } | null>(null);
  const requestIdRef = useRef<string>("");

  const supported = typeof window === "undefined" || pickMimeType() !== null;

  function stopMeters() {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    if (tickRef.current) clearInterval(tickRef.current);
    frameRef.current = null;
    tickRef.current = null;
  }

  function releaseMic() {
    stopMeters();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    audioContextRef.current?.close().catch(() => undefined);
    audioContextRef.current = null;
    setLevel(0);
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => releaseMic(), []);

  function currentElapsed() {
    return carriedRef.current + (recorderRef.current?.state === "recording" ? Date.now() - startedAtRef.current : 0);
  }

  function startTicking() {
    tickRef.current = window.setInterval(() => {
      const ms = currentElapsed();
      setElapsed(ms);
      if (ms >= MAX_MS) finish();
    }, 250);
  }

  async function start() {
    setError(null);
    const mimeType = pickMimeType();
    if (mimeType === null) {
      setError("This browser can't record audio. Try Chrome, Edge, Firefox or Safari.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
      streamRef.current = stream;

      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      context.createMediaStreamSource(stream).connect(analyser);
      audioContextRef.current = context;
      const samples = new Uint8Array(analyser.fftSize);
      const draw = () => {
        analyser.getByteTimeDomainData(samples);
        let peak = 0;
        for (const sample of samples) peak = Math.max(peak, Math.abs(sample - 128));
        setLevel(Math.min(1, peak / 64));
        frameRef.current = requestAnimationFrame(draw);
      };
      draw();

      const recorder = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: BITS_PER_SECOND } : { audioBitsPerSecond: BITS_PER_SECOND });
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const type = (recorder.mimeType || mimeType || "audio/webm").split(";")[0];
        blobRef.current = { blob: new Blob(chunksRef.current, { type }), mimeType: type, durationMs: carriedRef.current };
        releaseMic();
        void send();
      };
      recorderRef.current = recorder;
      carriedRef.current = 0;
      startedAtRef.current = Date.now();
      recorder.start(1000);
      requestIdRef.current = crypto.randomUUID();
      setElapsed(0);
      setPhase("recording");
      startTicking();
    } catch {
      releaseMic();
      setError("Couldn't use the microphone. Allow microphone access for this site in your browser and try again.");
    }
  }

  function togglePause() {
    const recorder = recorderRef.current;
    if (!recorder) return;
    if (recorder.state === "recording") {
      carriedRef.current += Date.now() - startedAtRef.current;
      recorder.pause();
      if (tickRef.current) clearInterval(tickRef.current);
      setPhase("paused");
    } else if (recorder.state === "paused") {
      startedAtRef.current = Date.now();
      recorder.resume();
      startTicking();
      setPhase("recording");
    }
  }

  function finish() {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    if (recorder.state === "recording") carriedRef.current += Date.now() - startedAtRef.current;
    if (tickRef.current) clearInterval(tickRef.current);
    setElapsed(carriedRef.current);
    setPhase("sending");
    recorder.stop();
  }

  async function send() {
    const recording = blobRef.current;
    if (!recording) return;
    setPhase("sending");
    setError(null);

    try {
      const audio = await blobToBase64(recording.blob);
      const result = await postJson<Capture>("/api/voice/capture-audio", {
        audio,
        mimeType: recording.mimeType,
        durationMs: recording.durationMs,
      });
      setCapture(result);
      setTitle(result.draft.thought.title);
      setSummary(result.draft.thought.summary);
      setBody(result.draft.thought.body);
      setMood(result.draft.thought.mood);
      setKeepTasks(result.draft.tasks.map(() => true));
      setKeepWorries(result.draft.worries.map(() => Boolean(result.worryParking)));
      setKeepNotes(result.draft.sessionNotes.map(() => true));
      setPhase("review");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't send the recording.");
      setPhase("idle");
    }
  }

  async function save() {
    if (!capture) return;
    setPhase("saving");
    setError(null);
    const tasks = capture.draft.tasks.filter((_, index) => keepTasks[index]);
    const worries = capture.worryParking ? capture.draft.worries.filter((_, index) => keepWorries[index]) : [];
    const sessionNotes = capture.draft.sessionNotes.filter((_, index) => keepNotes[index]);

    try {
      const result = await postJson<{ tasksCreated: number; worriesParked: number; sessionNotesAdded: number }>("/api/voice/save", {
        thought: { ...capture.draft.thought, title: title.trim(), summary: summary.trim(), body: body.trim(), mood },
        tasks,
        worries,
        sessionNotes,
        requestId: requestIdRef.current,
      });
      const extras = [
        result.tasksCreated ? `${result.tasksCreated} task${result.tasksCreated === 1 ? "" : "s"}` : null,
        result.worriesParked ? `${result.worriesParked} parked worr${result.worriesParked === 1 ? "y" : "ies"}` : null,
        result.sessionNotesAdded ? `${result.sessionNotesAdded} session note${result.sessionNotesAdded === 1 ? "" : "s"}` : null,
      ].filter(Boolean);
      setSavedLine(extras.length ? `Saved your thought with ${extras.join(", ")}.` : "Saved your thought.");
      blobRef.current = null;
      setPhase("saved");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't save. Try again.");
      setPhase("review");
    }
  }

  function reset() {
    setCapture(null);
    setError(null);
    setElapsed(0);
    blobRef.current = null;
    setPhase("idle");
  }

  const recordingNow = phase === "recording" || phase === "paused";
  const hint =
    phase === "idle"
      ? "Press the mic and talk. Pauses are fine."
      : phase === "paused"
        ? "Paused. Press the mic to carry on, or Done when you're finished."
        : elapsed >= WARN_MS
          ? `About a minute left. It stops by itself at ${formatElapsed(MAX_MS)}.`
          : "Listening. Take your time.";

  if (!supported) {
    return (
      <p className="rounded-2xl border border-emerald-950/10 bg-white p-5 text-sm text-stone-700">
        This browser can&apos;t record audio. Try Chrome, Edge, Firefox or Safari, or use the phone app.
      </p>
    );
  }

  if (phase === "saved") {
    return (
      <section className="rounded-[1.25rem] border border-emerald-950/10 bg-white p-6">
        <h2 className="font-[family:var(--font-display)] text-2xl font-semibold">A new flower is growing</h2>
        <p className="mt-2 text-sm text-stone-700">{savedLine}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/dashboard" className="inline-flex h-11 items-center rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white hover:bg-emerald-800">
            See today&apos;s garden
          </Link>
          <button type="button" onClick={reset} className="inline-flex h-11 items-center rounded-full border border-emerald-950/15 px-5 text-sm font-semibold text-stone-800 hover:bg-emerald-50">
            Speak another
          </button>
        </div>
      </section>
    );
  }

  if ((phase === "review" || phase === "saving") && capture) {
    const draft = capture.draft;
    return (
      <section className="grid gap-5">
        <div className="rounded-[1.25rem] border border-emerald-950/10 bg-white p-5 sm:p-6">
          <p className="text-xs font-semibold text-emerald-700">What you said</p>
          <p className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap text-sm leading-6 text-stone-700">{capture.transcript}</p>
        </div>

        <div className="grid gap-4 rounded-[1.25rem] border border-emerald-950/10 bg-white p-5 sm:p-6">
          <p className="text-xs font-semibold text-emerald-700">Journal card</p>
          <label className="grid gap-1 text-sm font-medium text-stone-700">
            Title
            <input id="voice-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} className="rounded-xl border border-emerald-950/15 bg-emerald-50/50 px-3 py-2.5 text-base text-stone-900 outline-none focus:border-emerald-700" />
          </label>
          <label className="grid gap-1 text-sm font-medium text-stone-700">
            Summary
            <textarea id="voice-summary" value={summary} onChange={(event) => setSummary(event.target.value)} maxLength={2000} rows={3} className="rounded-xl border border-emerald-950/15 bg-emerald-50/50 px-3 py-2.5 text-base text-stone-900 outline-none focus:border-emerald-700" />
          </label>
          <label className="grid gap-1 text-sm font-medium text-stone-700">
            Your words
            <textarea id="voice-body" value={body} onChange={(event) => setBody(event.target.value)} rows={6} className="rounded-xl border border-emerald-950/15 bg-emerald-50/50 px-3 py-2.5 text-base text-stone-900 outline-none focus:border-emerald-700" />
          </label>
          <div>
            <p className="text-sm font-medium text-stone-700">Mood</p>
            <div className="mt-2 grid grid-cols-5 gap-1.5 sm:grid-cols-10">
              {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={mood === value}
                  onClick={() => setMood(value)}
                  className={`h-11 rounded-xl text-sm font-semibold ${mood === value ? "bg-emerald-900 text-white" : "bg-emerald-50 text-stone-800 hover:bg-emerald-100"}`}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {draft.thought.emotions.map((emotion) => (
              <span key={emotion} className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-900">{emotion}</span>
            ))}
            {draft.thought.lifeArea ? <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900">{draft.thought.lifeArea}</span> : null}
            {draft.thought.tags.map((tag) => (
              <span key={tag} className="rounded-full bg-stone-100 px-3 py-1 text-xs text-stone-700">{tag}</span>
            ))}
          </div>
        </div>

        {draft.tasks.length > 0 ? (
          <div className="rounded-[1.25rem] border border-emerald-950/10 bg-white p-5 sm:p-6">
            <p className="text-xs font-semibold text-emerald-700">Tasks it heard</p>
            <ul className="mt-2 grid gap-1">
              {draft.tasks.map((task, index) => (
                <li key={`${task.title}-${index}`}>
                  <label className="flex min-h-11 items-center gap-3 text-sm text-stone-800">
                    <input type="checkbox" checked={keepTasks[index] ?? false} onChange={(event) => setKeepTasks((current) => current.map((value, i) => (i === index ? event.target.checked : value)))} className="h-5 w-5 accent-emerald-800" />
                    <span>
                      {task.title}
                      <span className="block text-xs text-stone-500">{task.date ?? "Inbox"} · {task.priority} priority</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {draft.worries.length > 0 ? (
          <div className="rounded-[1.25rem] border border-emerald-950/10 bg-white p-5 sm:p-6">
            <p className="text-xs font-semibold text-emerald-700">Worries to park</p>
            {capture.worryParking ? null : (
              <p className="mt-1 text-xs text-stone-500">Worries can be parked once a worry postponement is running.</p>
            )}
            <ul className="mt-2 grid gap-1">
              {draft.worries.map((worry, index) => (
                <li key={`${worry}-${index}`}>
                  <label className="flex min-h-11 items-center gap-3 text-sm text-stone-800">
                    <input type="checkbox" disabled={!capture.worryParking} checked={keepWorries[index] ?? false} onChange={(event) => setKeepWorries((current) => current.map((value, i) => (i === index ? event.target.checked : value)))} className="h-5 w-5 accent-emerald-800" />
                    {worry}
                  </label>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {draft.sessionNotes.length > 0 ? (
          <div className="rounded-[1.25rem] border border-emerald-950/10 bg-white p-5 sm:p-6">
            <p className="text-xs font-semibold text-emerald-700">For your next session</p>
            <ul className="mt-2 grid gap-1">
              {draft.sessionNotes.map((note, index) => (
                <li key={`${note}-${index}`}>
                  <label className="flex min-h-11 items-center gap-3 text-sm text-stone-800">
                    <input type="checkbox" checked={keepNotes[index] ?? false} onChange={(event) => setKeepNotes((current) => current.map((value, i) => (i === index ? event.target.checked : value)))} className="h-5 w-5 accent-emerald-800" />
                    {note}
                  </label>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={save}
            disabled={phase === "saving" || !title.trim() || !summary.trim()}
            className="inline-flex h-11 items-center rounded-full bg-emerald-900 px-6 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {phase === "saving" ? "Saving..." : "Save thought"}
          </button>
          <button type="button" onClick={reset} disabled={phase === "saving"} className="inline-flex h-11 items-center rounded-full border border-emerald-950/15 px-5 text-sm font-semibold text-stone-800 hover:bg-emerald-50">
            Discard and start again
          </button>
        </div>
      </section>
    );
  }

  const ring = 1 + level * 0.35;

  return (
    <section className="flex flex-col items-center gap-5 rounded-[1.5rem] bg-[var(--tn-garden-sky)] px-5 py-10 text-center">
      <div className="relative flex h-44 w-44 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-[#F2786B]/25 transition-transform duration-100 motion-reduce:transition-none"
          style={{ transform: `scale(${recordingNow && phase === "recording" ? ring : 1})` }}
        />
        <button
          type="button"
          onClick={phase === "idle" ? start : togglePause}
          disabled={phase === "sending"}
          aria-label={phase === "idle" ? "Start recording" : phase === "recording" ? "Pause recording" : "Carry on recording"}
          className="relative flex h-28 w-28 items-center justify-center rounded-full bg-[#F2786B] text-white shadow-lg transition hover:bg-[#E86659] disabled:opacity-60"
        >
          {phase === "recording" ? (
            <svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          ) : (
            <svg aria-hidden="true" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
          )}
        </button>
      </div>
      <p className="font-[family:var(--font-display)] text-4xl font-bold tabular-nums text-stone-900">{formatElapsed(elapsed)}</p>
      <p className="max-w-sm text-sm text-stone-700">{phase === "sending" ? "Listening back to what you said. This can take up to a minute." : hint}</p>
      {recordingNow ? (
        <button type="button" onClick={finish} className="inline-flex h-11 items-center rounded-full bg-emerald-900 px-6 text-sm font-semibold text-white hover:bg-emerald-800">
          Done
        </button>
      ) : null}
      {error ? (
        <div role="alert" className="grid gap-3">
          <p className="text-sm text-red-700">{error}</p>
          {blobRef.current ? (
            <button type="button" onClick={() => void send()} className="mx-auto inline-flex h-11 items-center rounded-full border border-emerald-950/20 bg-white px-5 text-sm font-semibold text-stone-800">
              Try sending again
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
