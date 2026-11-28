"use client";

/**
 * Voice support:
 *  - Speech-to-text: ElevenLabs Scribe via /api/stt when an ElevenLabs key is
 *    configured (records with MediaRecorder, sends the audio to the server to
 *    keep the key off the browser); otherwise the browser's Web Speech API
 *    (Chrome, Edge, Safari).
 *  - Text-to-speech via a natural neural voice (ElevenLabs/OpenAI through
 *    /api/tts) when configured, otherwise the best British browser voice.
 * Both degrade gracefully: if unsupported, the UI hides or disables the controls.
 * An always-listening "Hey Alfred" wake word is deliberately not included.
 */
import * as React from "react";
import { prepareSpeech, splitForSpeech } from "@/core/speech";
import { useAlfred } from "@/store/alfred-store";

interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionCtor = new () => RecognitionLike;

const noopSubscribe = () => () => {};

function getRecognition(): RecognitionCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/** The first audio format MediaRecorder supports here, for ElevenLabs recording. */
function getSupportedMime(): string | undefined {
  if (typeof window === "undefined" || typeof window.MediaRecorder === "undefined") return undefined;
  const ok = (type: string) => {
    try {
      return window.MediaRecorder.isTypeSupported(type);
    } catch {
      return false;
    }
  };
  for (const type of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (ok(type)) return type;
  }
  return undefined;
}

export function useSpeechRecognition(onFinal: (text: string) => void) {
  const browserSupported = React.useSyncExternalStore(noopSubscribe, () => Boolean(getRecognition()), () => false);
  const canRecord = React.useSyncExternalStore(
    noopSubscribe,
    () => typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia) && typeof window !== "undefined" && typeof window.MediaRecorder !== "undefined",
    () => false,
  );
  const [elevenReady, setElevenReady] = React.useState(false);
  const [elevenFailed, setElevenFailed] = React.useState(false);
  const [listening, setListening] = React.useState(false);
  const [transcribing, setTranscribing] = React.useState(false);
  const [interim, setInterim] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const recRef = React.useRef<RecognitionLike | null>(null);
  const mediaRef = React.useRef<{ recorder: MediaRecorder; stream: MediaStream } | null>(null);
  const finalRef = React.useRef(onFinal);
  React.useEffect(() => {
    finalRef.current = onFinal;
  }, [onFinal]);

  // Does the server have ElevenLabs speech-to-text configured?
  React.useEffect(() => {
    let alive = true;
    fetch("/api/stt")
      .then((r) => (r.ok ? r.json() : { available: false }))
      .then((s: { available?: boolean }) => {
        if (alive) setElevenReady(Boolean(s.available));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const useEleven = elevenReady && canRecord && !elevenFailed;

  // Browser Web Speech API: live transcription, no server round-trip.
  const startBrowser = React.useCallback(() => {
    const Ctor = getRecognition();
    if (!Ctor) {
      setError("Voice input isn't supported in this browser. Try Chrome, Edge or Safari, or type instead.");
      return;
    }
    setError(null);
    const rec = new Ctor();
    rec.lang = "en-GB";
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = "";
    rec.onresult = (e) => {
      let interimText = "";
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interimText += r[0].transcript;
      }
      setInterim(finalText + interimText);
    };
    rec.onerror = (e) => {
      setError(e.error === "not-allowed" ? "Microphone access was blocked. Allow it in your browser settings, or type instead." : e.error === "no-speech" ? "I didn't catch that. Try again." : "Voice input stopped unexpectedly.");
    };
    rec.onend = () => {
      setListening(false);
      setInterim("");
      if (finalText.trim()) finalRef.current(finalText.trim());
      recRef.current = null;
    };
    recRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  }, []);

  // ElevenLabs: record, then send the audio to the server to transcribe.
  const startEleven = React.useCallback(async () => {
    setError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("Microphone access was blocked. Allow it in your browser settings, or type instead.");
      return;
    }
    const mime = getSupportedMime();
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      setError("Voice recording isn't supported here. Try typing instead.");
      return;
    }
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      mediaRef.current = null;
      const type = recorder.mimeType || mime || "audio/webm";
      const blob = new Blob(chunks, { type });
      if (!blob.size) {
        setListening(false);
        return;
      }
      setTranscribing(true);
      void (async () => {
        try {
          const res = await fetch("/api/stt", { method: "POST", headers: { "Content-Type": type }, body: blob });
          if (!res.ok) throw new Error(`stt ${res.status}`);
          const data = (await res.json()) as { text?: string };
          const text = (data.text ?? "").trim();
          if (text) finalRef.current(text);
          else setError("I didn't catch that. Try again.");
        } catch {
          if (getRecognition()) {
            // Fall back to the browser's recogniser for the next attempt.
            setElevenFailed(true);
            setError("The voice service didn't respond, so I've switched to your browser's voice input. Tap the mic to try again.");
          } else {
            setError("Transcription failed. Please try again, or type instead.");
          }
        } finally {
          setTranscribing(false);
          setListening(false);
        }
      })();
    };
    mediaRef.current = { recorder, stream };
    setListening(true);
    recorder.start();
  }, []);

  const start = React.useCallback(() => {
    if (listening || transcribing) return;
    if (useEleven) void startEleven();
    else startBrowser();
  }, [useEleven, listening, transcribing, startEleven, startBrowser]);

  const stop = React.useCallback(() => {
    if (mediaRef.current) {
      if (mediaRef.current.recorder.state !== "inactive") mediaRef.current.recorder.stop();
    } else {
      recRef.current?.stop();
    }
  }, []);

  React.useEffect(
    () => () => {
      recRef.current?.abort();
      const m = mediaRef.current;
      if (m) {
        try {
          m.recorder.stop();
        } catch {
          /* already stopped */
        }
        m.stream.getTracks().forEach((t) => t.stop());
      }
    },
    [],
  );

  return { supported: useEleven || browserSupported, listening, transcribing, interim, error, start, stop, clearError: () => setError(null) };
}

const PREFERRED_VOICES = ["Daniel", "Arthur", "Google UK English Male", "Microsoft Ryan", "Microsoft Thomas", "Oliver", "Google UK English Female"];

/** Picks the most natural-sounding British voice the browser offers. */
export function pickVoice(voices: SpeechSynthesisVoice[], preferred?: string): SpeechSynthesisVoice | undefined {
  if (preferred) {
    const v = voices.find((x) => x.name === preferred);
    if (v) return v;
  }
  const score = (v: SpeechSynthesisVoice) => {
    let s = 0;
    if (/natural|neural|premium|enhanced/i.test(v.name)) s += 6;
    if (v.lang === "en-GB" || /united kingdom|british|\bUK\b/i.test(v.name)) s += 4;
    const i = PREFERRED_VOICES.findIndex((p) => v.name.startsWith(p));
    if (i >= 0) s += 3 - i * 0.2;
    return s;
  };
  return [...voices].filter((v) => v.lang.startsWith("en")).sort((a, b) => score(b) - score(a))[0] ?? voices[0];
}

export interface NaturalVoiceStatus {
  available: boolean;
  provider?: string;
  voice?: string;
}

// One voice at a time across the whole app: starting to speak anywhere stops everything else.
let playToken = 0;
let currentAudio: HTMLAudioElement | null = null;

function stopAll() {
  playToken += 1;
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

async function fetchSpeech(text: string): Promise<Blob> {
  const res = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
  if (!res.ok) throw new Error(`Voice service error ${res.status}`);
  return res.blob();
}

function playBlob(blob: Blob, token: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (token !== playToken) return resolve();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    currentAudio = audio;
    const finish = () => {
      URL.revokeObjectURL(url);
      resolve();
    };
    audio.onended = finish;
    audio.onpause = finish;
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Playback failed"));
    };
    audio.play().catch((error) => {
      URL.revokeObjectURL(url);
      reject(error);
    });
  });
}

export function useSpeechSynthesis() {
  const { state } = useAlfred();
  const prefs = state.settings.voice;
  const supported = React.useSyncExternalStore(noopSubscribe, () => "speechSynthesis" in window || "Audio" in window, () => false);
  const [speaking, setSpeaking] = React.useState(false);
  const [voices, setVoices] = React.useState<SpeechSynthesisVoice[]>([]);
  const [natural, setNatural] = React.useState<NaturalVoiceStatus>({ available: false });
  const mine = React.useRef(0);

  React.useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    const id = window.setTimeout(load, 0);
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      window.clearTimeout(id);
      window.speechSynthesis.removeEventListener("voiceschanged", load);
    };
  }, []);

  React.useEffect(() => {
    let alive = true;
    fetch("/api/tts")
      .then((r) => (r.ok ? r.json() : { available: false }))
      .then((status: NaturalVoiceStatus) => {
        if (alive) setNatural(status);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const cancel = React.useCallback(() => {
    stopAll();
    setSpeaking(false);
  }, []);

  const speakWithBrowser = React.useCallback((chunks: string[], token: number, voiceName: string, rate: number) => {
    if (!("speechSynthesis" in window) || !chunks.length) {
      if (mine.current === token) setSpeaking(false);
      return;
    }
    const voice = pickVoice(window.speechSynthesis.getVoices(), voiceName || undefined);
    chunks.forEach((chunk, i) => {
      const u = new SpeechSynthesisUtterance(chunk);
      if (voice) u.voice = voice;
      u.lang = voice?.lang ?? "en-GB";
      u.rate = rate * 0.97;
      u.pitch = 0.95;
      if (i === chunks.length - 1) {
        u.onend = () => {
          if (mine.current === token) setSpeaking(false);
        };
        u.onerror = u.onend;
      }
      window.speechSynthesis.speak(u);
    });
  }, []);

  const speak = React.useCallback(
    (text: string, opts: { voiceName?: string; rate?: number; engine?: "natural" | "browser" } = {}) => {
      stopAll();
      const token = playToken;
      mine.current = token;
      const chunks = splitForSpeech(prepareSpeech(text));
      if (!chunks.length) return;
      setSpeaking(true);
      const voiceName = opts.voiceName ?? prefs.voiceName;
      const rate = opts.rate ?? prefs.rate;
      if ((opts.engine ?? prefs.engine) !== "natural" || !natural.available) {
        speakWithBrowser(chunks, token, voiceName, rate);
        return;
      }
      void (async () => {
        let index = 0;
        try {
          let next = fetchSpeech(chunks[0]);
          for (; index < chunks.length; index += 1) {
            const blob = await next;
            if (token !== playToken) break;
            if (index + 1 < chunks.length) {
              next = fetchSpeech(chunks[index + 1]);
              next.catch(() => undefined); // handled when awaited
            }
            await playBlob(blob, token);
            if (token !== playToken) break;
          }
          if (mine.current === token) setSpeaking(false);
        } catch {
          // The natural voice failed (offline, quota…): finish with the free browser voice.
          if (token === playToken) speakWithBrowser(chunks.slice(index), token, voiceName, rate);
          else if (mine.current === token) setSpeaking(false);
        }
      })();
    },
    [natural.available, prefs.engine, prefs.rate, prefs.voiceName, speakWithBrowser],
  );

  return { supported, speaking, voices, natural, speak, cancel };
}
