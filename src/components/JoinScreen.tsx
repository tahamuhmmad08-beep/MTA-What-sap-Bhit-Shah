import { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Lock,
  MessageCircle,
  Phone,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { apiUrl, getStandaloneSnapshot, resolveAsset } from '../api';
import { BHIT_SHAH_SHRINE_PHOTO, COMMUNITY_AVATAR } from '../themes';
import { User } from '../types';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallControls';

interface JoinScreenProps {
  onJoined: (token: string, user: User) => void;
  onOpenOfflineSnapshot?: () => void;
}

export function JoinScreen({ onJoined, onOpenOfflineSnapshot }: JoinScreenProps) {
  const snapshot = getStandaloneSnapshot();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [about, setAbout] = useState('Available on MTA WhatsApp Bhit Shah');
  const [pin, setPin] = useState('');
  const [avatarPreview, setAvatarPreview] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (phone.replace(/\D/g, '').length < 6) {
      setError('Please enter your phone number (at least 6 digits) so friends can add you.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/auth/join'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          about: about.trim(),
          pin: pin.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: User;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        setError(data.error || 'Could not join. Please try again.');
        setLoading(false);
        return;
      }

      let finalUser = data.user;
      if (avatarFile) {
        const fd = new FormData();
        fd.append('file', avatarFile);
        const upRes = await fetch(apiUrl('/api/upload'), {
          method: 'POST',
          headers: { Authorization: `Bearer ${data.token}` },
          body: fd,
        });
        if (upRes.ok) {
          const upData = (await upRes.json()) as { url?: string };
          if (upData.url) {
            const patchRes = await fetch(apiUrl('/api/me'), {
              method: 'PATCH',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${data.token}`,
              },
              body: JSON.stringify({ avatar: upData.url }),
            });
            if (patchRes.ok) {
              const patched = (await patchRes.json()) as { user?: User };
              if (patched.user) finalUser = patched.user;
            }
          }
        }
      }

      onJoined(data.token, finalUser);
    } catch {
      setError('Server connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-[#075E54] via-[#0F766E] to-[#115E59] flex items-center justify-center p-4 overflow-hidden">
      {/* Subtle very-low-opacity Bhit Shah Shrine backdrop on Home */}
      <img
        src={resolveAsset(BHIT_SHAH_SHRINE_PHOTO)}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover opacity-10 pointer-events-none select-none"
      />

      <div className="relative z-10 w-full max-w-4xl bg-white dark:bg-[#111B21] rounded-3xl shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 border border-white/15">
        {/* Left Bhit Shah Shrine Showcase Panel (very low opacity photo overlay) */}
        <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-[540px] flex flex-col justify-between p-6 text-white overflow-hidden bg-gradient-to-b from-[#075E54] via-[#0F766E] to-[#064E3B]">
          <img
            src={resolveAsset(BHIT_SHAH_SHRINE_PHOTO)}
            alt="Bhit Shah Shrine"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-20"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#075E54]/65 via-transparent to-black/75" />

          <div className="relative z-10 flex items-center gap-3">
            <img
              src={resolveAsset(COMMUNITY_AVATAR)}
              alt="MTA WhatsApp Bhit Shah emblem"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-2xl object-cover ring-2 ring-white/40"
            />
            <div>
              <h1 className="font-display font-extrabold text-xl leading-tight">
                MTA WhatsApp
              </h1>
              <p className="text-xs font-medium text-emerald-200">
                Bhit Shah Edition
              </p>
            </div>
          </div>

          <div className="relative z-10 space-y-3 mt-8">
            <p className="font-display font-bold text-2xl leading-snug">
              Connect live with voice, video, photos, and colorful chats.
            </p>
            <ul className="space-y-2 text-xs sm:text-sm text-white/90">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>Real-time chat, voice messages & live calls</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>HD photos, videos, documents, locations & polls</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>24h Status updates, privacy controls & custom themes</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Right Join Form */}
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
          <div className="mb-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#00A884]">
                <Sparkles className="w-4 h-4" />
                <span>Instant Messenger Setup</span>
              </div>
              <PWAInstallButton />
            </div>
            <h2 className="font-display font-bold text-2xl text-slate-900 dark:text-slate-100">
              Create Your Profile
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Enter your name and phone number, then add friends by number to chat and call live.
            </p>
            {snapshot && onOpenOfflineSnapshot && (
              <div className="mt-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-emerald-900 dark:text-emerald-200">
                  <strong>Saved HTML Backup Detected:</strong> {snapshot.me.name} ({snapshot.rooms.length} chats)
                </div>
                <button
                  type="button"
                  onClick={onOpenOfflineSnapshot}
                  className="px-3 py-1.5 rounded-lg bg-[#00A884] text-white text-xs font-semibold cursor-pointer"
                >
                  Open Offline Snapshot
                </button>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-4">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                aria-label="Upload profile photo"
                className="relative w-16 h-16 rounded-full bg-gradient-to-br from-[#00A884] to-[#0284C7] text-white flex items-center justify-center overflow-hidden shrink-0 cursor-pointer group"
              >
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt="Avatar preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Camera className="w-6 h-6 group-hover:scale-110 transition-transform" />
                )}
              </button>
              <div>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="text-sm font-semibold text-[#00A884] hover:underline cursor-pointer"
                >
                  Upload profile photo (Optional)
                </button>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  You can update your photo anytime in Settings
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Display Name *
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Muhammad Taha"
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-slate-100 dark:bg-[#202C33] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00A884]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Phone Number *
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0313 1234567"
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-slate-100 dark:bg-[#202C33] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00A884]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Security PIN (Optional)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    maxLength={8}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="4-digit PIN"
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-slate-100 dark:bg-[#202C33] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00A884]"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                About Line
              </label>
              <input
                type="text"
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                maxLength={140}
                className="w-full h-11 px-4 rounded-xl bg-slate-100 dark:bg-[#202C33] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00A884]"
              />
            </div>

            {error && (
              <p className="text-xs font-medium text-rose-600 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 rounded-lg">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-[#00A884] to-[#059669] hover:opacity-95 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-opacity cursor-pointer disabled:opacity-60"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{loading ? 'Connecting...' : 'Enter MTA WhatsApp Bhit Shah'}</span>
            </button>
          </form>
        </div>
      </div>
      <OfflineIndicator />
    </div>
  );
}
