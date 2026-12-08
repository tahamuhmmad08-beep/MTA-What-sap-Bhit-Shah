import { Phone, PhoneIncoming, PhoneMissed, PhoneOutgoing, UserPlus, Video } from 'lucide-react';
import { CallRecord, ChatTheme, SavedContact, User } from '../types';
import { Avatar } from './Avatar';

interface CallsPanelProps {
  me: User;
  users: User[];
  contacts: SavedContact[];
  calls: CallRecord[];
  theme: ChatTheme;
  onStartCall: (peer: User, mode: 'voice' | 'video') => void;
  onOpenAddContact: () => void;
}

export function CallsPanel({
  me,
  users,
  contacts,
  calls,
  theme,
  onStartCall,
  onOpenAddContact,
}: CallsPanelProps) {
  const otherUsers = users.filter((u) => u.id !== me.id);

  return (
    <div className="h-full overflow-y-auto bg-slate-50 dark:bg-[#0B141A] p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className={`${theme.headerBg} text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3 shadow-sm`}>
          <div>
            <h2 className="font-display font-bold text-xl">Voice & Video Calls</h2>
            <p className="text-xs sm:text-sm text-white/85">
              Start a live WebRTC voice or video call with your saved contacts
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddContact}
            className="px-3.5 py-2 rounded-xl bg-white text-slate-900 text-xs sm:text-sm font-semibold flex items-center gap-1.5 hover:bg-white/90 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Contact</span>
          </button>
        </div>

        {/* Quick Dial Contacts */}
        <section className="bg-white dark:bg-[#111B21] border border-slate-200 dark:border-[#2A3942] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-[#202C33]">
            <h3 className="font-display font-bold text-sm text-slate-900 dark:text-slate-100">
              Your Contacts
            </h3>
          </div>
          {otherUsers.length === 0 ? (
            <div className="p-6 text-center space-y-2.5">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No connected contacts yet. Add your friend&apos;s phone number and share the app link with them to call live.
              </p>
              <button
                type="button"
                onClick={onOpenAddContact}
                className={`px-4 py-2 rounded-xl ${theme.accentBg} text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer`}
              >
                <UserPlus className="w-4 h-4" />
                <span>Add Contact by Number</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#202C33]">
              {otherUsers.map((person) => {
                const saved = contacts.find((c) => c.matchedUserId === person.id);
                const label = saved?.name || person.name;
                return (
                  <div
                    key={person.id}
                    className="px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        name={label}
                        src={person.avatar}
                        size="md"
                        isOnline={person.online}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {label}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {person.online ? 'Online · Ready for call' : person.phone}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onStartCall(person, 'voice')}
                        aria-label={`Voice call ${label}`}
                        className={`w-10 h-10 rounded-full ${theme.accentBg} text-white flex items-center justify-center cursor-pointer`}
                      >
                        <Phone className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartCall(person, 'video')}
                        aria-label={`Video call ${label}`}
                        className="w-10 h-10 rounded-full bg-slate-100 dark:bg-[#202C33] hover:bg-slate-200 dark:hover:bg-[#2A3942] text-slate-800 dark:text-slate-100 flex items-center justify-center cursor-pointer"
                      >
                        <Video className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Call Log */}
        <section className="bg-white dark:bg-[#111B21] border border-slate-200 dark:border-[#2A3942] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-[#202C33]">
            <h3 className="font-display font-bold text-sm text-slate-900 dark:text-slate-100">
              Recent Calls
            </h3>
          </div>
          {calls.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
              No calls placed yet. Tap the phone or video icon beside any online contact to start a live call.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#202C33]">
              {calls.map((c) => {
                const isCaller = c.callerId === me.id;
                const peerId = isCaller ? c.calleeId : c.callerId;
                const peer = users.find((u) => u.id === peerId);
                return (
                  <div
                    key={c.id}
                    className="px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        name={peer?.name || 'User'}
                        src={peer?.avatar}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {peer?.name || 'Member'}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 tabular-nums">
                          {c.status === 'missed' || c.status === 'declined' ? (
                            <PhoneMissed className="w-3.5 h-3.5 text-rose-500" />
                          ) : isCaller ? (
                            <PhoneOutgoing className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <PhoneIncoming className="w-3.5 h-3.5 text-sky-500" />
                          )}
                          <span>
                            {c.mode === 'video' ? 'Video' : 'Voice'} · {c.status}
                            {c.durationSec > 0 ? ` (${c.durationSec}s)` : ''}
                          </span>
                        </p>
                      </div>
                    </div>

                    {peer && (
                      <button
                        type="button"
                        onClick={() => onStartCall(peer, c.mode)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${theme.accentText} bg-slate-100 dark:bg-[#202C33] cursor-pointer`}
                      >
                        Call again
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
