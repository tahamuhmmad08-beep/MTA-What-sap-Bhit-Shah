import { useState } from 'react';
import { Check, Users, X } from 'lucide-react';
import { ChatTheme, User } from '../types';
import { Avatar } from './Avatar';

interface GroupModalProps {
  me: User;
  users: User[];
  theme: ChatTheme;
  onClose: () => void;
  onCreate: (payload: {
    name: string;
    description: string;
    memberIds: string[];
    type: 'group' | 'channel';
  }) => Promise<void>;
}

export function GroupModal({
  me,
  users,
  theme,
  onClose,
  onCreate,
}: GroupModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'group' | 'channel'>('group');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const others = users.filter((u) => u.id !== me.id);

  const toggleMember = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return;
    setLoading(true);
    try {
      await onCreate({
        name: name.trim(),
        description: description.trim(),
        memberIds: selectedIds,
        type,
      });
      onClose();
    } finally {
      setLoading(false);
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
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <Users className="w-4 h-4" />
            <span>New Group / Channel</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-[#2A3942]">
            <button
              type="button"
              onClick={() => setType('group')}
              className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                type === 'group'
                  ? 'bg-white dark:bg-[#111B21] text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Group Chat
            </button>
            <button
              type="button"
              onClick={() => setType('channel')}
              className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                type === 'channel'
                  ? 'bg-white dark:bg-[#111B21] text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Broadcast Channel
            </button>
          </div>

          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Group or channel name (e.g. Bhit Shah Friends)"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-[#2A3942] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00A884]"
          />

          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-[#2A3942] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00A884]"
          />

          <div>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
              Add Members ({selectedIds.length} selected)
            </p>
            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-[#2A3942] border border-slate-200 dark:border-[#2A3942] rounded-xl">
              {others.length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                  No connected contacts yet. Add friends by phone number first, or create a personal group now.
                </p>
              ) : (
                others.map((u) => {
                  const picked = selectedIds.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => toggleMember(u.id)}
                      className="w-full px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-[#2A3942] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={u.name} src={u.avatar} size="xs" />
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {u.name}
                        </span>
                      </div>
                      {picked && (
                        <span className="w-5 h-5 rounded-full bg-[#00A884] text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || name.trim().length < 2}
            className={`w-full py-2.5 rounded-xl ${theme.accentBg} disabled:opacity-50 text-white text-sm font-semibold cursor-pointer`}
          >
            {loading ? 'Creating...' : 'Create Group'}
          </button>
        </form>
      </div>
    </div>
  );
}
