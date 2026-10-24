"use client";

/**
 * Browser voice support (no external services):
 *  - Speech-to-text via the Web Speech API (Chrome, Edge, Safari).
 *  - Text-to-speech via speechSynthesis, preferring a British voice.
 * Both degrade gracefully: if unsupported, the UI hides or disables the controls.
 * An always-listening "Hey Alfred" wake word is deliberately not included.
 */
import * as React from "react";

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

export function useSpeechRecognition(onFinal: (text: string) => void) {
  const supported = React.useSyncExternalStore(noopSubscribe, () => Boolean(getRecognition()), () => false);
  const [listening, setListening] = React.useState(false);
  const [interim, setInterim] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const recRef = React.useRef<RecognitionLike | null>(null);
  const finalRef = React.useRef(onFinal);
  React.useEffect(() => {
    finalRef.current = onFinal;
  }, [onFinal]);

  const stop = React.useCallback(() => {
    recRef.current?.stop();
  }, []);

  const start = React.useCallback(() => {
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

  React.useEffect(() => () => recRef.current?.abort(), []);

  return { supported, listening, interim, error, start, stop, clearError: () => setError(null) };
}

const PREFERRED_VOICES = ["Daniel", "Arthur", "Google UK English Male", "Microsoft Ryan", "Oliver", "Google UK English Female"];

export function pickVoice(voices: SpeechSynthesisVoice[], preferred?: string): SpeechSynthesisVoice | undefined {
  if (preferred) {
    const v = voices.find((x) => x.name === preferred);
    if (v) return v;
  }
  for (const name of PREFERRED_VOICES) {
    const v = voices.find((x) => x.name.startsWith(name));
    if (v) return v;
  }
  return voices.find((v) => v.lang === "en-GB") ?? voices.find((v) => v.lang.startsWith("en"));
}

export function useSpeechSynthesis() {
  const supported = React.useSyncExternalStore(noopSubscribe, () => "speechSynthesis" in window, () => false);
  const [speaking, setSpeaking] = React.useState(false);
  const [voices, setVoices] = React.useState<SpeechSynthesisVoice[]>([]);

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

  const cancel = React.useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  const speak = React.useCallback(
    (text: string, opts: { voiceName?: string; rate?: number } = {}) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const clean = text.replace(/\*\*/g, "").replace(/[•>#]/g, "").replace(/\n+/g, " ").replace(/£\s?([\d,]+)/g, "$1 pounds").replace(/\s+/g, " ");
      const u = new SpeechSynthesisUtterance(clean);
      const voice = pickVoice(window.speechSynthesis.getVoices(), opts.voiceName);
      if (voice) u.voice = voice;
      u.lang = voice?.lang ?? "en-GB";
      u.rate = opts.rate ?? 1;
      u.onstart = () => setSpeaking(true);
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(u);
    },
    [],
  );

  return { supported, speaking, voices, speak, cancel };
}
