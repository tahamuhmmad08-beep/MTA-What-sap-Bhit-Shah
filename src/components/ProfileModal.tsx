import { useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { apiUrl } from '../api';
import { ChatTheme, User } from '../types';
import { Avatar } from './Avatar';

interface ProfileModalProps {
  me: User;
  token: string;
  theme: ChatTheme;
  onClose: () => void;
  onUpdated: (user: User) => void;
}

export function ProfileModal({
  me,
  token,
  theme,
  onClose,
  onUpdated,
}: ProfileModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState(me.name);
  const [about, setAbout] = useState(me.about);
  const [avatarUrl, setAvatarUrl] = useState(me.avatar);
  const [saving, setSaving] = useState(false);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const fd = new FormData();
    fd.append('file', f);
    const res = await fetch(apiUrl('/api/upload'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
    });
    if (res.ok) {
      const data = (await res.json()) as { url?: string };
      if (data.url) setAvatarUrl(data.url);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return;
    setSaving(true);
    try {
      const res = await fetch(apiUrl('/api/me'), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          about: about.trim(),
          avatar: avatarUrl,
        }),
      });
      const data = (await res.json()) as { user?: User };
      if (res.ok && data.user) {
        onUpdated(data.user);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white dark:bg-[#202C33] rounded-2xl shadow-2xl overflow-hidden">
        <div className={`${theme.headerBg} text-white px-5 py-3.5 flex items-center justify-between`}>
          <h2 className="font-display font-bold text-base">Your Profile</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          <div className="flex flex-col items-center gap-2">
            <div className="relative">
              <Avatar name={name || me.name} src={avatarUrl} size="xl" />
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                aria-label="Change profile photo"
                className={`absolute bottom-1 right-1 w-9 h-9 rounded-full ${theme.accentBg} text-white flex items-center justify-center shadow-md cursor-pointer`}
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{me.phone}</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Display Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-[#2A3942] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00A884]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              About
            </label>
            <input
              type="text"
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              maxLength={140}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-[#2A3942] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00A884]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className={`w-full py-2.5 rounded-xl ${theme.accentBg} text-white text-sm font-semibold cursor-pointer`}
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>
    </div>
  );
}
