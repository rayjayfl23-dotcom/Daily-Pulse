import { useEffect, useState, useSyncExternalStore } from "react";

type SpeechState = {
  /** What is being read (e.g. "brief:<url>"), or null when nothing is. */
  id: string | null;
  title: string;
  rate: number;
  /** 0 to 1: how much has been read. */
  progress: number;
};

const RATES = [1, 1.25, 1.5, 0.85];
const RATE_KEY = "dailypulse.listenRate";
const SERVER_STATE: SpeechState = { id: null, title: "", rate: 1, progress: 0 };

let state: SpeechState = { id: null, title: "", rate: 1, progress: 0 };
const listeners = new Set<() => void>();
let chunks: string[] = [];
let index = 0;
let run = 0;
let ready = false;

function emit(patch: Partial<SpeechState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function synth(): SpeechSynthesis | null {
  try {
    return typeof window !== "undefined" &&
      "speechSynthesis" in window &&
      typeof SpeechSynthesisUtterance !== "undefined"
      ? window.speechSynthesis
      : null;
  } catch {
    return null;
  }
}

/** The clearest US English voice on the device: premium and enhanced voices first. */
function pickVoice(s: SpeechSynthesis): SpeechSynthesisVoice | null {
  const all = s.getVoices();
  const us = all.filter((v) => /^en[-_]US/i.test(v.lang));
  const pool = us.length ? us : all.filter((v) => /^en/i.test(v.lang));
  const score = (v: SpeechSynthesisVoice) =>
    (/premium/i.test(v.name) ? 8 : 0) +
    (/enhanced|natural|neural/i.test(v.name) ? 4 : 0) +
    (/^(Ava|Zoe|Samantha|Allison|Evan|Nathan|Joelle|Noelle|Susan|Tom)\b/i.test(v.name) ? 2 : 0) +
    (/Google US English/i.test(v.name) ? 2 : 0) +
    (v.localService ? 1 : 0);
  return [...pool].sort((a, b) => score(b) - score(a))[0] ?? null;
}

/** Sentences grouped into chunks of about 200 characters: browsers cut off one long utterance after ~15 s. */
function toChunks(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  const sentences = clean.match(/[^.!?]+[.!?]+["”’)]*\s*|[^.!?]+$/g) ?? [clean];
  const out: string[] = [];
  let buf = "";
  for (const sentence of sentences) {
    if (buf && (buf + sentence).length > 200) {
      out.push(buf.trim());
      buf = "";
    }
    buf += sentence;
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

function speakFrom(token: number) {
  const s = synth();
  if (!s || token !== run) return;
  if (index >= chunks.length) {
    emit({ id: null, title: "", progress: 0 });
    return;
  }
  const utterance = new SpeechSynthesisUtterance(chunks[index]);
  utterance.lang = "en-US";
  utterance.rate = state.rate;
  const voice = pickVoice(s);
  if (voice) utterance.voice = voice;
  utterance.onend = () => {
    if (token !== run) return;
    index += 1;
    emit({ progress: chunks.length ? index / chunks.length : 1 });
    speakFrom(token);
  };
  utterance.onerror = (event) => {
    if (token !== run || event.error === "interrupted" || event.error === "canceled") return;
    index += 1;
    speakFrom(token);
  };
  s.speak(utterance);
}

/** Cancels whatever is speaking, then speaks from the current chunk. Safari drops a speak() right after cancel(). */
function restart() {
  const s = synth();
  if (!s) return;
  run += 1;
  const token = run;
  const busy = s.speaking || s.pending;
  s.cancel();
  // Nothing playing: speak in the tap itself, which iOS needs for the first utterance.
  if (busy) window.setTimeout(() => speakFrom(token), 80);
  else speakFrom(token);
}

function play(id: string, title: string, text: string) {
  if (!synth()) return;
  chunks = toChunks(text);
  index = 0;
  emit({ id, title, progress: 0 });
  restart();
}

function stop() {
  run += 1;
  chunks = [];
  index = 0;
  try {
    synth()?.cancel();
  } catch {
    // nothing to stop
  }
  if (state.id) emit({ id: null, title: "", progress: 0 });
}

function cycleRate() {
  const next = RATES[(RATES.indexOf(state.rate) + 1) % RATES.length] ?? 1;
  try {
    window.localStorage.setItem(RATE_KEY, String(next));
  } catch {
    // storage unavailable: this visit only
  }
  emit({ rate: next });
  if (state.id) restart();
}

function toggle(id: string, title: string, text: string) {
  if (state.id === id) stop();
  else play(id, title, text);
}

/** Once per app load: the saved speed, warm the voice list, stop when the app goes to the background. */
function setup() {
  if (ready) return;
  ready = true;
  try {
    const saved = Number(window.localStorage.getItem(RATE_KEY));
    if (RATES.includes(saved) && saved !== state.rate) emit({ rate: saved });
  } catch {
    // storage unavailable: normal speed
  }
  const s = synth();
  if (!s) return;
  s.getVoices();
  s.addEventListener?.("voiceschanged", () => s.getVoices());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") stop();
  });
}

/**
 * Pulse's read-aloud: one voice for the whole app (starting a new item stops the last), spoken sentence by sentence
 * with the device's best US English voice, at a speed the reader picks (saved on the device).
 */
export function useSpeech() {
  const current = useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    setup();
    setSupported(synth() != null);
  }, []);

  return { ...current, supported, play, stop, toggle, cycleRate };
}