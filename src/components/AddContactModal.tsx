import { useState } from 'react';
import { Check, Link2, Phone, User as UserIcon, UserPlus, X } from 'lucide-react';
import { apiUrl, getInviteShareUrl } from '../api';
import { ChatRoom, ChatTheme, SavedContact, User } from '../types';

interface AddContactModalProps {
  token: string;
  theme: ChatTheme;
  initialName?: string;
  initialPhone?: string;
  onClose: () => void;
  onContactSaved: (payload: {
    contacts: SavedContact[];
    matchedUser: User | null;
    room: ChatRoom | null;
  }) => void;
}

export function AddContactModal({
  token,
  theme,
  initialName = '',
  initialPhone = '',
  onClose,
  onContactSaved,
}: AddContactModalProps) {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pendingInvite, setPendingInvite] = useState<{
    name: string;
    phone: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 1 || phone.replace(/\D/g, '').length < 5) {
      setError('Please enter a valid name and phone number (at least 5 digits).');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/contacts'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
        }),
      });
      const data = (await res.json()) as {
        contacts?: SavedContact[];
        matchedUser?: User | null;
        room?: ChatRoom | null;
        error?: string;
      };
      if (!res.ok || !data.contacts) {
        setError(data.error || 'Could not save contact. Please try again.');
        return;
      }

      onContactSaved({
        contacts: data.contacts,
        matchedUser: data.matchedUser || null,
        room: data.room || null,
      });

      if (data.matchedUser && data.room) {
        onClose();
      } else {
        setPendingInvite({ name: name.trim(), phone: phone.trim() });
      }
    } catch {
      setError('Connection error while saving contact.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyInvite = () => {
    navigator.clipboard?.writeText(getInviteShareUrl()).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white dark:bg-[#202C33] rounded-2xl shadow-2xl overflow-hidden">
        <div
          className={`${theme.headerBg} text-white px-5 py-3.5 flex items-center justify-between`}
        >
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <UserPlus className="w-4 h-4" />
            <span>Add Contact by Number</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {pendingInvite ? (
          <div className="p-5 space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-2">
              <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                Contact Saved: {pendingInvite.name}
              </p>
              <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                <strong>{pendingInvite.phone}</strong> has not opened MTA WhatsApp Bhit
                Shah yet. Share the app link with them so they can register with this
                phone number—once they join, you can chat, send media, and call each
                other immediately.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyInvite}
                className={`flex-1 h-10 rounded-xl ${theme.accentBg} text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer`}
              >
                {copied ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
                <span>{copied ? 'App Link Copied!' : 'Copy App Invite Link'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-4 rounded-xl bg-slate-100 dark:bg-[#2A3942] text-slate-800 dark:text-slate-100 text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Enter your friend&apos;s name and phone number. If they are already using
              MTA WhatsApp Bhit Shah with that number, their chat will open right away.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Contact Name *
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Ali Hassan"
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-slate-100 dark:bg-[#2A3942] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00A884]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Phone Number *
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g., 0313 1234567 or +92 313 1234567"
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-slate-100 dark:bg-[#2A3942] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00A884]"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs font-medium text-rose-600 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 rounded-lg">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`w-full h-11 rounded-xl ${theme.accentBg} disabled:opacity-60 text-white text-sm font-semibold cursor-pointer flex items-center justify-center gap-2`}
            >
              <UserPlus className="w-4 h-4" />
              <span>{loading ? 'Saving...' : 'Save Contact'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
