import { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play } from 'lucide-react';

interface VoiceMessagePlayerProps {
  src: string;
  durationSec?: number;
  waveform?: number[];
  isMe: boolean;
}

function formatAudioTime(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export function VoiceMessagePlayer({
  src,
  durationSec = 0,
  waveform = [25, 55, 40, 80, 65, 35, 70, 90, 50, 30, 60, 85, 45, 75, 40, 55, 30, 65, 50, 35],
  isMe,
}: VoiceMessagePlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [total, setTotal] = useState(durationSec);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);

  useEffect(() => {
    const audio = new Audio(src);
    audioRef.current = audio;

    const onLoaded = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setTotal(audio.duration);
      }
    };
    const onTime = () => setCurrent(audio.currentTime);
    const onEnded = () => {
      setPlaying(false);
      setCurrent(0);
    };

    audio.addEventListener('loadedmetadata', onLoaded);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.pause();
      audio.removeEventListener('loadedmetadata', onLoaded);
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnded);
    };
  }, [src]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio.playbackRate = speed;
      audio.play().catch(() => {});
      setPlaying(true);
    }
  };

  const cycleSpeed = () => {
    const next: 1 | 1.5 | 2 = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    setSpeed(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    }
  };

  const progressRatio = total > 0 ? Math.min(1, current / total) : 0;

  return (
    <div className="flex items-center gap-2.5 min-w-[220px] sm:min-w-[260px] py-1">
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? 'Pause voice note' : 'Play voice note'}
        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95 ${
          isMe
            ? 'bg-[#00A884] text-white'
            : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white'
        }`}
      >
        {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
      </button>

      <div className="flex-1 min-w-0">
        <div className="flex items-end gap-0.5 h-6">
          {waveform.map((val, idx) => {
            const barRatio = idx / Math.max(1, waveform.length - 1);
            const active = barRatio <= progressRatio;
            return (
              <span
                key={idx}
                style={{ height: `${Math.max(20, Math.min(100, val))}%` }}
                className={`flex-1 rounded-full transition-colors ${
                  active
                    ? 'bg-[#00A884]'
                    : 'bg-slate-400/45 dark:bg-slate-500/55'
                }`}
              />
            );
          })}
        </div>
        <div className="flex items-center justify-between text-[10px] opacity-75 mt-1 tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Mic className="w-3 h-3" />
            {playing ? formatAudioTime(current) : formatAudioTime(total || durationSec)}
          </span>
          <button
            type="button"
            onClick={cycleSpeed}
            className="font-semibold hover:underline cursor-pointer"
          >
            {speed}x
          </button>
        </div>
      </div>
    </div>
  );
}
