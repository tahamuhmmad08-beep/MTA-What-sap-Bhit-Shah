import { useState } from 'react';
import {
  Archive,
  BellOff,
  Check,
  CheckCheck,
  Link2,
  Moon,
  Pin,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ChatRoom, ChatTheme, SavedContact, User, UserSettings } from '../types';
import { getInviteShareUrl } from '../api';
import { Avatar } from './Avatar';

interface ChatSidebarProps {
  me: User;
  users: User[];
  contacts: SavedContact[];
  rooms: ChatRoom[];
  activeRoomId: string | null;
  theme: ChatTheme;
  darkMode: boolean;
  settings: UserSettings;
  onToggleDarkMode: () => void;
  onSelectRoom: (roomId: string) => void;
  onStartDirectChat: (userId: string) => void;
  onOpenAddContact: () => void;
  onDeleteContact: (contactId: string) => void;
  onOpenNewGroup: () => void;
  onOpenEditProfile: () => void;
  onOpenSettings: () => void;
  onTogglePinRoom: (roomId: string) => void;
  onToggleArchiveRoom: (roomId: string) => void;
}

function formatShortTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function ChatSidebar({
  me,
  users,
  contacts,
  rooms,
  activeRoomId,
  theme,
  darkMode,
  settings,
  onToggleDarkMode,
  onSelectRoom,
  onStartDirectChat,
  onOpenAddContact,
  onDeleteContact,
  onOpenNewGroup,
  onOpenEditProfile,
  onOpenSettings,
  onTogglePinRoom,
  onToggleArchiveRoom,
}: ChatSidebarProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<
    'all' | 'unread' | 'groups' | 'archived' | 'contacts'
  >('all');
  const [copiedInvite, setCopiedInvite] = useState(false);

  const getRoomDisplay = (room: ChatRoom) => {
    if (room.type === 'direct') {
      if (room.memberIds.length === 1) {
        return {
          title: `${me.name} (You)`,
          avatar: me.avatar,
          online: true,
        };
      }
      const otherId = room.memberIds.find((id) => id !== me.id);
      const savedContact = contacts.find((c) => c.matchedUserId === otherId);
      const other = users.find((u) => u.id === otherId);
      if (other) {
        return {
          title: savedContact?.name || other.name,
          avatar: other.avatar,
          online: settings.showOnlineStatus ? other.online : false,
        };
      }
    }
    return {
      title: room.name,
      avatar: room.avatar,
      online: false,
    };
  };

  const getUnreadCount = (room: ChatRoom) =>
    room.messages.filter((m) => m.senderId !== me.id && !m.readBy.includes(me.id))
      .length;

  const sortedRooms = [...rooms].sort((a, b) => {
    const aPinned = settings.pinnedRoomIds.includes(a.id) ? 1 : 0;
    const bPinned = settings.pinnedRoomIds.includes(b.id) ? 1 : 0;
    if (aPinned !== bPinned) return bPinned - aPinned;
    const aTime = a.messages[a.messages.length - 1]?.createdAt || a.createdAt;
    const bTime = b.messages[b.messages.length - 1]?.createdAt || b.createdAt;
    return bTime.localeCompare(aTime);
  });

  const filteredRooms = sortedRooms.filter((room) => {
    const info = getRoomDisplay(room);
    const isArchived = settings.archivedRoomIds.includes(room.id);
    if (filter === 'archived') {
      if (!isArchived) return false;
    } else if (isArchived) {
      return false;
    }
    if (search.trim() && !info.title.toLowerCase().includes(search.trim().toLowerCase())) {
      return false;
    }
    if (filter === 'unread') return getUnreadCount(room) > 0;
    if (filter === 'groups') return room.type === 'group' || room.type === 'channel';
    return true;
  });

  const filteredContacts = contacts.filter(
    (c) =>
      c.name.toLowerCase().includes(search.trim().toLowerCase()) ||
      c.phone.toLowerCase().includes(search.trim().toLowerCase())
  );

  const handleCopyInvite = () => {
    const shareUrl = getInviteShareUrl();
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2400);
  };

  return (
    <aside className="flex flex-col h-full bg-white dark:bg-[#111B21] border-r border-slate-200 dark:border-[#2A3942]">
      {/* Top Colorful Brand Header */}
      <div
        className={`${theme.headerBg} text-white px-4 py-3 flex items-center justify-between gap-2`}
      >
        <button
          type="button"
          onClick={onOpenEditProfile}
          className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
        >
          <Avatar name={me.name} src={me.avatar} size="md" isOnline />
          <div className="min-w-0">
            <h1 className="font-display font-bold text-sm sm:text-base leading-tight truncate">
              MTA WhatsApp Bhit Shah
            </h1>
            <p className="text-[11px] text-white/85 truncate group-hover:underline">
              {me.name} · Edit profile
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleCopyInvite}
            title="Copy invite link to share with friends"
            aria-label="Copy invite link"
            className="h-9 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            {copiedInvite ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Link2 className="w-3.5 h-3.5" />
            )}
            <span>{copiedInvite ? 'Copied!' : 'Invite'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAddContact}
            title="Add contact by phone number"
            aria-label="Add contact"
            className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenNewGroup}
            title="Create new group"
            aria-label="Create new group"
            className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Settings"
            aria-label="Open settings"
            className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Light mode' : 'Dark mode'}
            className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Search & Filter Row */}
      <div className="p-3 space-y-2.5 border-b border-slate-100 dark:border-[#202C33]">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          placeholder="Search chats, contacts, or numbers"
          className="w-full h-9 pl-9 pr-8 rounded-xl bg-slate-100 dark:bg-[#202C33] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00A884]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'unread', label: 'Unread' },
              { id: 'groups', label: 'Groups' },
              { id: 'contacts', label: `Contacts (${contacts.length})` },
              {
                id: 'archived',
                label: `Archived (${settings.archivedRoomIds.length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                filter === tab.id
                  ? `${theme.accentBg} text-white`
                  : 'bg-slate-100 dark:bg-[#202C33] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#2A3942]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chats or Saved Contacts List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-[#202C33]">
        {filter === 'contacts' ? (
          <>
            <div className="p-3 bg-slate-50 dark:bg-[#111B21]">
              <button
                type="button"
                onClick={onOpenAddContact}
                className={`w-full py-2.5 px-3 rounded-xl ${theme.accentBg} text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-xs`}
              >
                <UserPlus className="w-4 h-4" />
                <span>Add Contact by Phone Number</span>
              </button>
            </div>

            {filteredContacts.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Users className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  No saved contacts yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                  Save your friend&apos;s phone number and send them the invite link. Once
                  they join with that number, they appear here ready to chat and call.
                </p>
              </div>
            ) : (
              filteredContacts.map((c) => {
                const matched =
                  c.matchedUser ||
                  users.find((u) => u.id === c.matchedUserId) ||
                  null;
                return (
                  <div
                    key={c.id}
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-[#202C33] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (matched) onStartDirectChat(matched.id);
                        else handleCopyInvite();
                      }}
                      className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                    >
                      <Avatar
                        name={c.name}
                        src={matched?.avatar}
                        size="md"
                        isOnline={Boolean(matched?.online)}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {c.name}
                          </p>
                          <span
                            className={`text-[11px] font-medium shrink-0 ${
                              matched
                                ? matched.online
                                  ? 'text-emerald-600'
                                  : 'text-slate-400'
                                : 'text-amber-600'
                            }`}
                          >
                            {matched
                              ? matched.online
                                ? 'Online'
                                : 'Tap to chat'
                              : 'Not joined · Invite'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {c.phone}
                          {matched?.about ? ` · ${matched.about}` : ''}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteContact(c.id)}
                      title="Remove contact"
                      aria-label={`Remove ${c.name}`}
                      className="w-8 h-8 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 text-slate-400 hover:text-rose-500 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })
            )}
          </>
        ) : filteredRooms.length === 0 ? (
          <div className="p-8 text-center space-y-2.5">
            <Users className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              No chats in this view
            </p>
            <button
              type="button"
              onClick={onOpenAddContact}
              className={`px-3.5 py-2 rounded-xl ${theme.accentBg} text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add Friend by Number</span>
            </button>
          </div>
        ) : (
          filteredRooms.map((room) => {
            const info = getRoomDisplay(room);
            const lastMsg = room.messages[room.messages.length - 1];
            const unread = getUnreadCount(room);
            const active = room.id === activeRoomId;
            const isPinned = settings.pinnedRoomIds.includes(room.id);
            const isMuted = settings.mutedRoomIds.includes(room.id);
            const isArchived = settings.archivedRoomIds.includes(room.id);

            let preview = room.description || 'Tap to send a message';
            if (lastMsg) {
              if (lastMsg.deleted) preview = 'Message deleted';
              else if (lastMsg.type === 'image') preview = 'Photo';
              else if (lastMsg.type === 'video') preview = 'Video';
              else if (lastMsg.type === 'audio') preview = 'Voice message';
              else if (lastMsg.type === 'file') preview = lastMsg.fileName || 'Document';
              else if (lastMsg.type === 'poll') preview = `Poll: ${lastMsg.pollQuestion}`;
              else if (lastMsg.type === 'location')
                preview = `Location: ${lastMsg.location?.label || 'Shared pin'}`;
              else if (lastMsg.type === 'contact')
                preview = `Contact: ${lastMsg.sharedContact?.name || 'Shared card'}`;
              else preview = lastMsg.text;
            }

            const isMyLast = lastMsg?.senderId === me.id;
            const isReadByOthers =
              settings.readReceipts &&
              lastMsg &&
              room.memberIds.some((id) => id !== me.id && lastMsg.readBy.includes(id));

            return (
              <div
                key={room.id}
                className={`group flex items-center gap-2 pr-2 transition-colors ${
                  active
                    ? 'bg-slate-100 dark:bg-[#2A3942]'
                    : 'hover:bg-slate-50 dark:hover:bg-[#202C33]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectRoom(room.id)}
                  className="flex-1 min-w-0 px-4 py-3 flex items-center gap-3 text-left cursor-pointer"
                >
                  <Avatar
                    name={info.title}
                    src={info.avatar}
                    size="md"
                    isOnline={info.online}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {info.title}
                      </p>
                      <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                        {lastMsg ? formatShortTime(lastMsg.createdAt) : ''}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                        {isMyLast &&
                          (isReadByOthers ? (
                            <CheckCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                          ) : (
                            <Check className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          ))}
                        <span className="truncate">{preview}</span>
                      </p>

                      <div className="flex items-center gap-1 shrink-0">
                        {isPinned && <Pin className="w-3 h-3 text-slate-400" />}
                        {isMuted && <BellOff className="w-3 h-3 text-slate-400" />}
                        {unread > 0 && (
                          <span
                            className={`min-w-[20px] h-5 px-1.5 rounded-full ${theme.accentBg} text-white text-[11px] font-bold tabular-nums flex items-center justify-center`}
                          >
                            {unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>

                {/* Quick Pin & Archive actions */}
                <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onTogglePinRoom(room.id)}
                    title={isPinned ? 'Unpin chat' : 'Pin chat'}
                    className="w-7 h-7 rounded-lg hover:bg-slate-200 dark:hover:bg-[#374248] flex items-center justify-center text-slate-500 cursor-pointer"
                  >
                    <Pin className={`w-3.5 h-3.5 ${isPinned ? 'text-[#00A884]' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleArchiveRoom(room.id)}
                    title={isArchived ? 'Unarchive chat' : 'Archive chat'}
                    className="w-7 h-7 rounded-lg hover:bg-slate-200 dark:hover:bg-[#374248] flex items-center justify-center text-slate-500 cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
