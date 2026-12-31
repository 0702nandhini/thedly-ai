import { Check, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from './ui';

const BARS = 120; // more than fit: the oldest are cut off on the left
const LABEL = { starting: 'Waiting for your microphone…', transcribing: 'Turning your voice into text…' };
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** Live loudness bars and a timer, sampled from the `useVoice` meter. */
function Waveform({ meter }) {
  const [{ bars, seconds }, setView] = useState({ bars: Array(BARS).fill(0), seconds: 0 });
  useEffect(() => {
    const id = setInterval(() => setView((view) => ({
      bars: [...view.bars.slice(1), Math.min(1, meter.current.level * 7)],
      seconds: Math.floor((performance.now() - meter.current.startedAt) / 1000),
    })), 80);
    return () => clearInterval(id);
  }, [meter]);

  return (
    <>
      <span aria-hidden className="flex h-7 min-w-0 flex-1 items-center justify-end gap-[3px] overflow-hidden">
        {bars.map((level, i) => <span key={i} className="w-[3px] shrink-0 rounded-full bg-coral transition-[height] duration-75" style={{ height: `${12 + level * 88}%` }} />)}
      </span>
      <span className="w-9 text-right font-mono text-xs text-muted">{clock(seconds)}</span>
    </>
  );
}

/** Replaces the message box while a voice question is recorded and transcribed. */
export default function VoiceBar({ voice: { status, meter, finish, cancel } }) {
  const recording = status === 'recording';
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') cancel();
      if (e.key === 'Enter' && !e.target.closest?.('button')) { e.preventDefault(); finish(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cancel, finish]);

  return (
    <div className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
      <Button variant="ghost" size="icon" className="-ml-2" onClick={cancel} aria-label="Cancel voice input"><X className="size-4" /></Button>
      <span role="status" className={recording ? 'sr-only' : 'shimmer-text flex-1 text-sm font-semibold'}>{LABEL[status] ?? 'Listening'}</span>
      {recording && <Waveform meter={meter} />}
      <Button variant="accent" size="icon" loading={status === 'transcribing'} disabled={!recording} onClick={finish} aria-label="Finish and turn into text">
        {status !== 'transcribing' && <Check className="size-4" strokeWidth={3} />}
      </Button>
    </div>
  );
}
