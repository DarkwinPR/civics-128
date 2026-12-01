import { t } from '../i18n';
interface SpeechRecognitionAlternativeLike {
  readonly transcript: string;
  readonly confidence: number;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  readonly [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionEventLike extends Event {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    readonly [index: number]: SpeechRecognitionResultLike | undefined;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
}

interface SpeechRecognitionInstanceLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function isSpeechRecognitionSupported(): boolean {
  return typeof window !== 'undefined' && getSpeechRecognitionCtor() !== null;
}

export function getEnglishVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSynthesisSupported()) return [];
  const voices = window.speechSynthesis.getVoices();
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  return english.sort((a, b) => {
    const aUS = a.lang.toLowerCase() === 'en-us' ? 0 : 1;
    const bUS = b.lang.toLowerCase() === 'en-us' ? 0 : 1;
    if (aUS !== bUS) return aUS - bUS;
    return a.name.localeCompare(b.name);
  });
}

// ---------------------------------------------------------------------------
// Text to speech
//
// Browsers have a few well-known speech bugs this module works around:
// - Chrome stops long utterances after ~15 seconds, so text is spoken in
//   sentence-sized pieces (and kept alive on desktop Chrome).
// - An utterance that is garbage-collected never fires "end", which used to
//   stall the listen mode; every utterance in flight is kept referenced and a
//   watchdog moves on if "end" never arrives.
// - Android often swallows an utterance queued right after cancel(), so a
//   short gap is left after cancelling.
// ---------------------------------------------------------------------------

export type SpeechLang = 'en' | 'es';

export interface SpeechSegment {
  text: string;
  /** Default English (the interview language). */
  lang?: SpeechLang;
  /** Silence after this segment, in milliseconds. */
  pauseAfterMs?: number;
}

export interface SpeakOptions {
  rate?: number;
  voiceURI?: string;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
  /** Called when each segment starts (index in the segments array). */
  onSegment?: (index: number) => void;
}

let queueId = 0;
const inFlight = new Set<SpeechSynthesisUtterance>();
let keepAliveTimer: number | undefined;

/** Split text into pieces of at most ~maxLen characters at natural breaks. */
export function splitForSpeech(text: string, maxLen = 180): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?;:]+[.!?;:]*["”’)]*\s*/g) ?? [clean];
  const out: string[] = [];
  for (const raw of sentences) {
    const sentence = raw.trim();
    if (!sentence) continue;
    if (sentence.length <= maxLen) {
      out.push(sentence);
      continue;
    }
    let current = '';
    for (const part of sentence.split(/\s+/)) {
      if ((current + ' ' + part).trim().length > maxLen && current) {
        out.push(current.trim());
        current = part;
      } else {
        current = `${current} ${part}`;
      }
    }
    if (current.trim()) out.push(current.trim());
  }
  return out;
}

const NATURAL_HINTS = /(natural|neural|enhanced|premium|online|siri|samantha|google)/i;

function voicesFor(lang: SpeechLang): SpeechSynthesisVoice[] {
  if (!isSpeechSynthesisSupported()) return [];
  return window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang));
}

/** True when the device has a voice for that language. */
export function hasVoiceFor(lang: SpeechLang): boolean {
  return voicesFor(lang).length > 0;
}

/** The chosen voice if it fits the language, otherwise the most natural-sounding one. */
export function pickVoice(lang: SpeechLang, voiceURI?: string): SpeechSynthesisVoice | undefined {
  const voices = voicesFor(lang);
  if (!voices.length) return undefined;
  const chosen = voiceURI ? voices.find((v) => v.voiceURI === voiceURI) : undefined;
  if (chosen) return chosen;
  const preferredLocales = lang === 'en' ? ['en-us'] : ['es-us', 'es-mx', 'es-419', 'es-es'];
  const score = (v: SpeechSynthesisVoice) => {
    const loc = v.lang.toLowerCase().replace('_', '-');
    let s = 0;
    const idx = preferredLocales.indexOf(loc);
    if (idx >= 0) s += 10 - idx;
    if (NATURAL_HINTS.test(v.name)) s += 4;
    if (v.default) s += 1;
    return s;
  };
  return [...voices].sort((a, b) => score(b) - score(a))[0];
}

/** Desktop Chrome/Edge stop speaking after ~15 s unless nudged; mobile must not be nudged. */
function needsKeepAlive(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /Chrome|Chromium|Edg\//.test(ua) && !/Android|Mobile/.test(ua);
}

function stopKeepAlive(): void {
  window.clearInterval(keepAliveTimer);
  keepAliveTimer = undefined;
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  queueId += 1;
  stopKeepAlive();
  window.speechSynthesis.cancel();
  inFlight.clear();
}

/**
 * Speak several segments in order (questions, answers, a Spanish explanation…),
 * reliably reporting when everything has been said. Returns false when the
 * browser cannot speak.
 */
export function speakSequence(segments: SpeechSegment[], options: SpeakOptions = {}): boolean {
  if (!isSpeechSynthesisSupported()) {
    options.onError?.();
    return false;
  }
  const synth = window.speechSynthesis;
  const wasBusy = synth.speaking || synth.pending;
  stopSpeaking();
  const id = queueId;
  const rate = options.rate ?? 0.95;

  const pieces = segments.flatMap((seg, segIndex) => {
    const chunks = splitForSpeech(seg.text);
    return chunks.map((text, i) => ({
      text,
      lang: seg.lang ?? 'en',
      segIndex,
      first: i === 0,
      pauseAfterMs: i === chunks.length - 1 ? seg.pauseAfterMs ?? 0 : 0,
    }));
  });

  let k = 0;
  let started = false;
  let gapTimer: number | undefined;

  const done = () => {
    if (id !== queueId) return;
    stopKeepAlive();
    options.onEnd?.();
  };

  const speakNext = () => {
    if (id !== queueId) return;
    const piece = pieces[k++];
    if (!piece) {
      done();
      return;
    }
    const u = new SpeechSynthesisUtterance(piece.text);
    u.lang = piece.lang === 'es' ? 'es-US' : 'en-US';
    u.rate = rate;
    const voice = pickVoice(piece.lang, piece.lang === 'en' ? options.voiceURI : undefined);
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang;
    }
    let finished = false;
    // Generous estimate of how long the piece takes; past that, move on anyway.
    const words = piece.text.split(/\s+/).length;
    const watchdog = window.setTimeout(() => finish(), (words * 520) / Math.max(0.5, rate) + 4000);
    const finish = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(watchdog);
      inFlight.delete(u);
      if (id !== queueId) return;
      gapTimer = window.setTimeout(speakNext, piece.pauseAfterMs);
    };
    u.onstart = () => {
      if (id !== queueId) return;
      if (!started) {
        started = true;
        options.onStart?.();
      }
      if (piece.first) options.onSegment?.(piece.segIndex);
    };
    u.onend = finish;
    u.onerror = (event) => {
      const err = (event as SpeechSynthesisErrorEvent).error;
      if (id !== queueId || err === 'interrupted' || err === 'canceled') {
        finish();
        return;
      }
      finish();
    };
    inFlight.add(u);
    synth.speak(u);
  };

  if (needsKeepAlive()) {
    keepAliveTimer = window.setInterval(() => {
      if (id !== queueId) return stopKeepAlive();
      if (synth.speaking && !synth.paused) {
        synth.pause();
        synth.resume();
      }
    }, 9000);
  }

  // Leave Android a moment after cancel() so the first piece is not swallowed.
  gapTimer = window.setTimeout(speakNext, wasBusy ? 120 : 30);
  void gapTimer;
  return true;
}

/** Speak one text in English (questions, answers, sentences). */
export function speakText(text: string, options: SpeakOptions = {}): boolean {
  return speakSequence([{ text, lang: 'en' }], options);
}

export interface ListeningSession {
  stop: () => void;
  abort: () => void;
}

export function startListening(callbacks: {
  onStart?: () => void;
  onInterim?: (transcript: string) => void;
  onFinal?: (transcript: string) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
}): ListeningSession | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    callbacks.onError?.(t('mic.unsupported'));
    return null;
  }

  // Stop TTS before opening the mic so the mic does not capture the prompt audio.
  stopSpeaking();

  const recognition = new Ctor();
  recognition.lang = 'en-US';
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let finalTranscript = '';

  recognition.onstart = () => {
    callbacks.onStart?.();
  };

  recognition.onresult = (event: SpeechRecognitionEventLike) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const text = result?.[0]?.transcript ?? '';
      if (result?.isFinal) {
        finalTranscript += `${text} `;
      } else {
        interim += text;
      }
    }

    const combined = `${finalTranscript}${interim}`.trim();
    if (combined) {
      callbacks.onInterim?.(combined);
    }
  };

  recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
    const messages: Record<string, string> = {
      'not-allowed': t('mic.denied'),
      'service-not-allowed': t('mic.blocked'),
      'no-speech': t('mic.noSpeech'),
      'audio-capture': t('mic.noDevice'),
      network: t('mic.network'),
      aborted: '',
    };
    const msg = messages[event.error] ?? t('mic.other', { code: event.error });
    if (msg) {
      callbacks.onError?.(msg);
    }
  };

  recognition.onend = () => {
    const trimmed = finalTranscript.trim();
    if (trimmed) {
      callbacks.onFinal?.(trimmed);
    }
    callbacks.onEnd?.();
  };

  try {
    recognition.start();
  } catch {
    callbacks.onError?.(t('mic.startFailed'));
    return null;
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignore already-stopped recognition.
      }
    },
    abort: () => {
      try {
        recognition.abort();
      } catch {
        // Ignore already-aborted recognition.
      }
    },
  };
}
