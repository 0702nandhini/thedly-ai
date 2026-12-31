import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

const MAX_SECONDS = 60;
const SILENCE_MS = 2500; // stop by itself after this much quiet, once something was said
const SPEECH_LEVEL = 0.012; // loudness (0–1) that counts as talking
const FORMATS = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];

export const voiceSupported = Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder && window.AudioContext);

const MIC_ERRORS = {
  NotAllowedError: 'Microphone access is blocked. Allow it in your browser’s site settings, then try again.',
  NotFoundError: 'No microphone was found. Connect one and try again.',
  NotReadableError: 'Your microphone is being used by another app. Close it and try again.',
};

/**
 * Records a spoken question and turns it into text on the server.
 * status: 'idle' → 'starting' → 'recording' → 'transcribing' → 'idle'.
 * `meter.current` holds { level, startedAt } for a live waveform, without re-rendering the page.
 */
export function useVoice({ onText, onError }) {
  const [status, setStatus] = useState('idle');
  const session = useRef(null);
  const meter = useRef({ level: 0, startedAt: 0 });
  const handlers = useRef({});
  useEffect(() => { handlers.current = { onText, onError }; });

  /** Stops listening and turns off the browser's recording indicator. */
  const release = (s) => {
    clearInterval(s.timer);
    s.stream?.getTracks().forEach((track) => track.stop());
    if (s.audio && s.audio.state !== 'closed') s.audio.close();
  };

  const cancel = useCallback(() => {
    const s = session.current;
    if (!s) return;
    session.current = null; // anything still running for this session is now ignored
    s.request.abort();
    release(s);
    setStatus('idle');
  }, []);

  const finish = useCallback(() => {
    const recorder = session.current?.recorder;
    if (recorder?.state === 'recording') recorder.stop();
  }, []);

  const start = useCallback(async () => {
    if (session.current) return;
    const s = { request: new AbortController(), chunks: [], heard: false };
    session.current = s;
    const active = () => session.current === s;
    const end = (error) => {
      if (!active()) return;
      session.current = null;
      setStatus('idle');
      if (error) handlers.current.onError(error);
    };

    const transcribe = async () => {
      release(s);
      if (!active()) return;
      if (!s.heard) return end('We didn’t hear anything. Check your microphone and try again.');
      setStatus('transcribing');
      try {
        const body = new Blob(s.chunks, { type: s.recorder.mimeType });
        const { text } = await api('/ai/transcribe', { method: 'POST', body, signal: s.request.signal });
        if (!active()) return;
        if (text) handlers.current.onText(text);
        end(text ? null : 'We couldn’t make out any words. Please try again.');
      } catch (err) {
        end(err.message);
      }
    };

    setStatus('starting');
    try {
      s.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (!active()) return release(s); // cancelled while the browser was asking for permission
      s.recorder = new MediaRecorder(s.stream, { mimeType: FORMATS.find((f) => MediaRecorder.isTypeSupported(f)), audioBitsPerSecond: 32000 });
      s.recorder.ondataavailable = (e) => s.chunks.push(e.data);
      s.recorder.onstop = transcribe; // also runs if the microphone is unplugged

      s.audio = new AudioContext();
      s.audio.resume();
      const analyser = s.audio.createAnalyser();
      s.audio.createMediaStreamSource(s.stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);

      s.recorder.start();
      let lastHeard = performance.now();
      meter.current = { level: 0, startedAt: lastHeard };
      s.timer = setInterval(() => {
        const now = performance.now();
        const measuring = s.audio.state === 'running';
        analyser.getFloatTimeDomainData(samples);
        meter.current.level = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
        if (!measuring || meter.current.level > SPEECH_LEVEL) { s.heard = true; lastHeard = now; }
        if ((s.heard && now - lastHeard > SILENCE_MS) || now - meter.current.startedAt > MAX_SECONDS * 1000) finish();
      }, 60);
      setStatus('recording');
    } catch (err) {
      release(s);
      end(MIC_ERRORS[err.name] ?? 'Voice input couldn’t start. Please try again.');
    }
  }, [finish]);

  useEffect(() => cancel, [cancel]); // turn the microphone off when leaving the page

  return { status, meter, start, finish, cancel };
}
