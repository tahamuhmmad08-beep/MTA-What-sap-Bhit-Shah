import { useEffect, useState } from 'react';
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from 'lucide-react';
import { ActiveCallState } from '../types';
import { Avatar } from './Avatar';

interface CallOverlayProps {
  call: ActiveCallState;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  micMuted: boolean;
  cameraOff: boolean;
  mediaError?: string;
  onAccept: () => void;
  onReject: () => void;
  onEnd: () => void;
  onToggleMic: () => void;
  onToggleCamera: () => void;
}

function formatCallDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export function CallOverlay({
  call,
  localStream,
  remoteStream,
  micMuted,
  cameraOff,
  mediaError,
  onAccept,
  onReject,
  onEnd,
  onToggleMic,
  onToggleCamera,
}: CallOverlayProps) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (call.status !== 'connected' || !call.startedAt) {
      setElapsed(0);
      return;
    }
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - call.startedAt!) / 1000));
    }, 500);
    return () => clearInterval(timer);
  }, [call.status, call.startedAt]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Live Call"
      className="fixed inset-0 z-50 bg-gradient-to-br from-[#075E54] via-[#0B141A] to-[#111B21] text-white flex flex-col justify-between p-6"
    >
      {/* Top Info */}
      <div className="text-center space-y-1 pt-4">
        <p className="text-xs font-semibold text-emerald-300 tracking-wide">
          MTA WhatsApp Bhit Shah · {call.mode === 'video' ? 'Video Call' : 'Voice Call'}
        </p>
        <h2 className="font-display font-bold text-2xl sm:text-3xl">
          {call.peerUser.name}
        </h2>
        <p className="text-sm text-white/75 tabular-nums">
          {call.status === 'ringing' && call.direction === 'incoming' && 'Incoming call...'}
          {call.status === 'ringing' && call.direction === 'outgoing' && 'Ringing...'}
          {call.status === 'connecting' && 'Connecting audio/video...'}
          {call.status === 'connected' && formatCallDuration(elapsed)}
        </p>
        {mediaError && (
          <p className="text-xs text-amber-300 mt-1 max-w-md mx-auto">
            {mediaError}
          </p>
        )}
      </div>

      {/* Center Video or Avatar Stage */}
      <div className="relative flex-1 flex items-center justify-center my-6">
        {call.mode === 'video' && remoteStream ? (
          <video
            autoPlay
            playsInline
            ref={(el) => {
              if (el && el.srcObject !== remoteStream) el.srcObject = remoteStream;
            }}
            className="w-full max-w-2xl h-full max-h-[60vh] rounded-3xl object-cover bg-black border border-white/15"
          />
        ) : (
          <div className="flex flex-col items-center">
            <div className="p-2 rounded-full ring-4 ring-emerald-400/35">
              <Avatar name={call.peerUser.name} src={call.peerUser.avatar} size="xl" />
            </div>
            {remoteStream && (
              <audio
                autoPlay
                ref={(el) => {
                  if (el && el.srcObject !== remoteStream) el.srcObject = remoteStream;
                }}
              />
            )}
          </div>
        )}

        {/* Picture-in-Picture Local Video */}
        {call.mode === 'video' && localStream && !cameraOff && (
          <video
            autoPlay
            muted
            playsInline
            ref={(el) => {
              if (el && el.srcObject !== localStream) el.srcObject = localStream;
            }}
            className="w-28 sm:w-36 aspect-[3/4] rounded-2xl object-cover border-2 border-white/30 shadow-2xl absolute bottom-3 right-3 sm:right-10"
          />
        )}
      </div>

      {/* Bottom Controls */}
      <div className="flex items-center justify-center gap-5 pb-6">
        {call.status === 'ringing' && call.direction === 'incoming' ? (
          <>
            <button
              type="button"
              onClick={onReject}
              aria-label="Decline call"
              className="w-16 h-16 rounded-full bg-rose-600 hover:bg-rose-700 flex items-center justify-center shadow-lg cursor-pointer"
            >
              <PhoneOff className="w-7 h-7" />
            </button>
            <button
              type="button"
              onClick={onAccept}
              aria-label="Accept call"
              className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-600 flex items-center justify-center shadow-lg cursor-pointer"
            >
              <Phone className="w-7 h-7" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onToggleMic}
              aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
              className={`w-13 h-13 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                micMuted ? 'bg-white text-slate-900' : 'bg-white/15 hover:bg-white/25 text-white'
              }`}
            >
              {micMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
            </button>

            {call.mode === 'video' && (
              <button
                type="button"
                onClick={onToggleCamera}
                aria-label={cameraOff ? 'Turn camera on' : 'Turn camera off'}
                className={`w-13 h-13 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                  cameraOff ? 'bg-white text-slate-900' : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {cameraOff ? <VideoOff className="w-6 h-6" /> : <Video className="w-6 h-6" />}
              </button>
            )}

            <button
              type="button"
              onClick={onEnd}
              aria-label="End call"
              className="w-15 h-15 rounded-full bg-rose-600 hover:bg-rose-700 flex items-center justify-center shadow-lg cursor-pointer"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
