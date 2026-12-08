import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Ban,
  BarChart3,
  BellOff,
  Check,
  CheckCheck,
  Download,
  FileText,
  Film,
  FolderOpen,
  Forward,
  Image as ImageIcon,
  MapPin,
  Mic,
  MoreVertical,
  Paperclip,
  Pencil,
  Phone,
  Pin,
  Plus,
  Reply,
  Search,
  Send,
  Smile,
  Star,
  Timer,
  Trash2,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import { apiUrl, resolveAsset } from '../api';
import { BHIT_SHAH_SHRINE_PHOTO, BOTANICAL_WALLPAPER } from '../themes';
import {
  ChatMessage,
  ChatRoom,
  ChatTheme,
  LocationPayload,
  SavedContact,
  SharedContactPayload,
  User,
  UserSettings,
} from '../types';
import { Avatar } from './Avatar';
import { VoiceMessagePlayer } from './VoiceMessagePlayer';

interface ChatWindowProps {
  me: User;
  room: ChatRoom;
  allRooms: ChatRoom[];
  users: User[];
  contacts: SavedContact[];
  theme: ChatTheme;
  settings: UserSettings;
  typingUsers: Record<string, 'typing' | 'recording' | 'idle'>;
  token: string;
  onBackMobile: () => void;
  onSendMessage: (payload: {
    roomId: string;
    type: ChatMessage['type'];
    text: string;
    mediaUrl?: string;
    fileName?: string;
    fileSize?: number;
    durationSec?: number;
    waveform?: number[];
    pollQuestion?: string;
    pollOptions?: { id: string; text: string }[];
    location?: LocationPayload;
    sharedContact?: SharedContactPayload;
    replyToId?: string;
    expiresInSec?: number;
  }) => void;
  onEditMessage: (roomId: string, messageId: string, text: string) => void;
  onReact: (roomId: string, messageId: string, emoji: string) => void;
  onStar: (roomId: string, messageId: string) => void;
  onDelete: (roomId: string, messageId: string) => void;
  onVotePoll: (roomId: string, messageId: string, optionId: string) => void;
  onTypingState: (roomId: string, state: 'typing' | 'recording' | 'idle') => void;
  onStartCall: (peer: User, mode: 'voice' | 'video') => void;
  onTogglePinRoom: (roomId: string) => void;
  onToggleMuteRoom: (roomId: string) => void;
  onToggleArchiveRoom: (roomId: string) => void;
  onToggleBlockUser: (userId: string) => void;
  onOpenDirectChat: (userId: string) => void;
  onOpenAddContact: (name?: string, phone?: string) => void;
}

const REACTION_EMOJIS = ['❤️', '😂', '👍', '😮', '🙏', '🔥'];
const STICKERS = [
  '🌙 Bhit Shah',
  '💚 Greetings!',
  '🎉 Congratulations!',
  '☕ Tea Time',
  '🤲 Best Wishes',
  '🌟 Awesome!',
];
const QUICK_EMOJIS = [
  '😀',
  '😂',
  '❤️',
  '😍',
  '🙌',
  '👍',
  '🔥',
  '🎉',
  '🤲',
  '✨',
  '🌹',
  '☕',
];

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function formatBytes(bytes?: number) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ChatWindow({
  me,
  room,
  allRooms,
  users,
  contacts,
  theme,
  settings,
  typingUsers,
  token,
  onBackMobile,
  onSendMessage,
  onEditMessage,
  onReact,
  onStar,
  onDelete,
  onVotePoll,
  onTypingState,
  onStartCall,
  onTogglePinRoom,
  onToggleMuteRoom,
  onToggleArchiveRoom,
  onToggleBlockUser,
  onOpenDirectChat,
  onOpenAddContact,
}: ChatWindowProps) {
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [forwardMsg, setForwardMsg] = useState<ChatMessage | null>(null);

  const [attachOpen, setAttachOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [mediaDrawerOpen, setMediaDrawerOpen] = useState(false);
  const [mediaTab, setMediaTab] = useState<'photos' | 'videos' | 'audio' | 'docs'>(
    'photos'
  );
  const [menuOpen, setMenuOpen] = useState(false);

  const [inChatSearchOpen, setInChatSearchOpen] = useState(false);
  const [inChatQuery, setInChatQuery] = useState('');

  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [starredOnly, setStarredOnly] = useState(false);
  const [disappearingSec, setDisappearingSec] = useState(0);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  // Voice Note Recording State
  const [isRecording, setIsRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordStartRef = useRef<number>(0);
  const recordTimerRef = useRef<number | null>(null);
  const cancelRecordingRef = useRef(false);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);

  const otherPeer =
    room.type === 'direct' && room.memberIds.length === 2
      ? users.find((u) => u.id !== me.id && room.memberIds.includes(u.id)) || null
      : null;

  const savedPeerContact = otherPeer
    ? contacts.find((c) => c.matchedUserId === otherPeer.id) || null
    : null;

  const isPeerBlocked = Boolean(
    otherPeer && settings.blockedUserIds.includes(otherPeer.id)
  );
  const isPinned = settings.pinnedRoomIds.includes(room.id);
  const isMuted = settings.mutedRoomIds.includes(room.id);
  const isArchived = settings.archivedRoomIds.includes(room.id);

  const displayTitle =
    room.type === 'direct'
      ? room.memberIds.length === 1
        ? `${me.name} (You)`
        : savedPeerContact?.name || otherPeer?.name || room.name
      : room.name;

  const displayAvatar =
    room.type === 'direct'
      ? room.memberIds.length === 1
        ? me.avatar
        : otherPeer?.avatar || room.avatar
      : room.avatar;

  const activeTypers = Object.entries(typingUsers)
    .filter(([uid, st]) => uid !== me.id && st !== 'idle')
    .map(([uid, st]) => ({
      name: users.find((u) => u.id === uid)?.name.split(' ')[0] || 'Someone',
      st,
    }));

  let subtitle = '';
  if (isPeerBlocked) {
    subtitle = 'Blocked contact';
  } else if (activeTypers.length > 0) {
    const first = activeTypers[0];
    subtitle =
      first.st === 'recording'
        ? `${first.name} is recording voice...`
        : `${first.name} is typing...`;
  } else if (otherPeer) {
    subtitle = settings.showOnlineStatus
      ? otherPeer.online
        ? 'Online now'
        : `Last seen ${formatTime(otherPeer.lastSeen)}`
      : otherPeer.phone;
  } else if (room.memberIds.length === 1) {
    subtitle = 'Personal cloud notes & saved files';
  } else {
    subtitle = `${room.memberIds.length} members`;
  }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room.id, room.messages.length]);

  const handleTextChange = (val: string) => {
    setText(val);
    if (settings.showTypingStatus) {
      onTypingState(room.id, val.trim() ? 'typing' : 'idle');
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = window.setTimeout(() => {
        onTypingState(room.id, 'idle');
      }, 1500);
    }
  };

  const handleSendText = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!text.trim() || isPeerBlocked) return;
    onSendMessage({
      roomId: room.id,
      type: 'text',
      text: text.trim(),
      replyToId: replyTo?.id,
      expiresInSec: disappearingSec || undefined,
    });
    setText('');
    setReplyTo(null);
    setEmojiOpen(false);
    if (settings.showTypingStatus) onTypingState(room.id, 'idle');
  };

  const uploadAndSend = async (
    file: File,
    msgType: 'image' | 'video' | 'file' | 'audio',
    extra?: { durationSec?: number; waveform?: number[] }
  ) => {
    setUploadError('');
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(apiUrl('/api/upload'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const data = (await res.json()) as {
        url?: string;
        fileName?: string;
        size?: number;
        error?: string;
      };
      if (!res.ok || !data.url) {
        setUploadError(data.error || 'Upload failed.');
        return;
      }

      onSendMessage({
        roomId: room.id,
        type: msgType,
        text: msgType === 'file' ? file.name : '',
        mediaUrl: data.url,
        fileName: data.fileName || file.name,
        fileSize: data.size || file.size,
        durationSec: extra?.durationSec,
        waveform: extra?.waveform,
        replyToId: replyTo?.id,
        expiresInSec: disappearingSec || undefined,
      });
      setReplyTo(null);
    } catch {
      setUploadError('Could not upload file. Check connection.');
    } finally {
      setUploading(false);
    }
  };

  const startVoiceRecording = async () => {
    if (isPeerBlocked) return;
    setUploadError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      cancelRecordingRef.current = false;
      recordStartRef.current = Date.now();
      setRecordSec(0);
      setIsRecording(true);
      if (settings.showTypingStatus) onTypingState(room.id, 'recording');

      recordTimerRef.current = window.setInterval(() => {
        setRecordSec(Math.floor((Date.now() - recordStartRef.current) / 1000));
      }, 300);

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
        if (settings.showTypingStatus) onTypingState(room.id, 'idle');
        setIsRecording(false);

        if (cancelRecordingRef.current || chunksRef.current.length === 0) return;

        const durationSec = Math.max(
          1,
          Math.round((Date.now() - recordStartRef.current) / 1000)
        );
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const ext = blob.type.includes('ogg') ? 'ogg' : 'webm';
        const file = new File([blob], `voice_note_${Date.now()}.${ext}`, {
          type: blob.type,
        });
        const waveform = Array.from({ length: 22 }, () =>
          Math.floor(25 + Math.random() * 70)
        );
        await uploadAndSend(file, 'audio', { durationSec, waveform });
      };

      recorderRef.current = recorder;
      recorder.start();
    } catch {
      setUploadError('Microphone access is needed to record a voice message.');
    }
  };

  const stopVoiceRecording = (cancel: boolean) => {
    cancelRecordingRef.current = cancel;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleShareLocation = () => {
    setAttachOpen(false);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          onSendMessage({
            roomId: room.id,
            type: 'location',
            text: '',
            location: {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              label: 'Live GPS Location',
            },
          });
        },
        () => {
          // Clean fallback coordinates for Bhit Shah, Sindh if browser blocks GPS
          onSendMessage({
            roomId: room.id,
            type: 'location',
            text: '',
            location: {
              lat: 25.8065,
              lng: 68.4914,
              label: 'Bhit Shah, Sindh',
            },
          });
        },
        { timeout: 4000 }
      );
    } else {
      onSendMessage({
        roomId: room.id,
        type: 'location',
        text: '',
        location: {
          lat: 25.8065,
          lng: 68.4914,
          label: 'Bhit Shah, Sindh',
        },
      });
    }
  };

  const handleCreatePoll = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!pollQuestion.trim() || cleanedOpts.length < 2) return;

    onSendMessage({
      roomId: room.id,
      type: 'poll',
      text: '',
      pollQuestion: pollQuestion.trim(),
      pollOptions: cleanedOpts.map((opt, idx) => ({
        id: `opt_${Date.now()}_${idx}`,
        text: opt,
      })),
    });
    setPollQuestion('');
    setPollOptions(['', '']);
    setPollOpen(false);
  };

  const handleExportChatTxt = () => {
    const lines = room.messages.map((m) => {
      const sender = users.find((u) => u.id === m.senderId)?.name || 'User';
      const content = m.deleted ? '[Deleted]' : m.text || `[${m.type}]`;
      return `[${new Date(m.createdAt).toLocaleString()}] ${sender}: ${content}`;
    });
    const blob = new Blob(
      [`MTA WhatsApp Bhit Shah — ${displayTitle}\n\n${lines.join('\n')}`],
      { type: 'text/plain' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${displayTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    setMenuOpen(false);
  };

  const visibleMessages = room.messages.filter((m) => {
    if (starredOnly && !m.starredBy.includes(me.id)) return false;
    if (inChatQuery.trim()) {
      const q = inChatQuery.trim().toLowerCase();
      return (
        m.text.toLowerCase().includes(q) ||
        (m.fileName && m.fileName.toLowerCase().includes(q)) ||
        (m.pollQuestion && m.pollQuestion.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const fontSizeClass =
    settings.fontSize === 'small'
      ? 'text-xs'
      : settings.fontSize === 'large'
      ? 'text-base'
      : 'text-sm';

  const bubbleRadiusClass =
    settings.bubbleStyle === 'sharp'
      ? 'rounded-md'
      : settings.bubbleStyle === 'classic'
      ? 'rounded-xl'
      : 'rounded-2xl';

  const wallpaperUrl =
    settings.wallpaperMode === 'botanical'
      ? resolveAsset(BOTANICAL_WALLPAPER)
      : settings.wallpaperMode === 'bhit-shrine'
      ? resolveAsset(BHIT_SHAH_SHRINE_PHOTO)
      : '';

  const sharedPhotos = room.messages.filter((m) => m.type === 'image' && m.mediaUrl && !m.deleted);
  const sharedVideos = room.messages.filter((m) => m.type === 'video' && m.mediaUrl && !m.deleted);
  const sharedAudio = room.messages.filter((m) => m.type === 'audio' && m.mediaUrl && !m.deleted);
  const sharedDocs = room.messages.filter((m) => m.type === 'file' && m.mediaUrl && !m.deleted);

  return (
    <section className="flex flex-col h-full bg-[#EFEAE2] dark:bg-[#0B141A] relative overflow-hidden">
      {/* Very Low Opacity Bhit Shah Shrine / Wallpaper Layer */}
      {wallpaperUrl && (
        <div
          aria-hidden="true"
          style={{
            backgroundImage: `url(${wallpaperUrl})`,
            backgroundSize: settings.wallpaperMode === 'botanical' ? '420px' : 'cover',
            backgroundPosition: 'center',
            opacity: settings.wallpaperOpacity / 100,
          }}
          className="absolute inset-0 pointer-events-none select-none"
        />
      )}

      {/* Colorful Header */}
      <header
        className={`relative z-20 ${theme.headerBg} text-white px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 shadow-sm`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="Back to chats"
            className="md:hidden w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <Avatar
            name={displayTitle}
            src={displayAvatar}
            size="md"
            isOnline={settings.showOnlineStatus ? otherPeer?.online : false}
          />
          <div className="min-w-0">
            <h2 className="font-display font-bold text-sm sm:text-base truncate leading-tight">
              {displayTitle}
            </h2>
            <p className="text-xs text-white/85 truncate">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0 relative">
          {otherPeer && !isPeerBlocked && (
            <>
              <button
                type="button"
                onClick={() => onStartCall(otherPeer, 'voice')}
                title="Voice Call"
                aria-label="Start voice call"
                className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <Phone className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onStartCall(otherPeer, 'video')}
                title="Video Call"
                aria-label="Start video call"
                className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <Video className="w-5 h-5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setInChatSearchOpen((s) => !s)}
            title="Search in chat"
            aria-label="Search in chat"
            className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
              inChatSearchOpen ? 'bg-white/25' : 'hover:bg-white/15'
            }`}
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setMediaDrawerOpen(true)}
            title="Shared media & files"
            aria-label="Shared media and files"
            className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <FolderOpen className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() =>
              setDisappearingSec((prev) =>
                prev === 0 ? 86400 : prev === 86400 ? 60 : 0
              )
            }
            title="Disappearing messages timer"
            aria-label="Toggle disappearing messages"
            className={`h-9 px-2 rounded-lg flex items-center gap-1 text-xs font-semibold cursor-pointer ${
              disappearingSec > 0 ? 'bg-white/25' : 'hover:bg-white/15'
            }`}
          >
            <Timer className="w-4 h-4" />
            {disappearingSec > 0 && (
              <span className="hidden sm:inline">
                {disappearingSec === 60 ? '1m' : '24h'}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setStarredOnly((s) => !s)}
            title="Starred messages"
            aria-label="Toggle starred messages"
            className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
              starredOnly ? 'bg-white/25' : 'hover:bg-white/15'
            }`}
          >
            <Star
              className={`w-4 h-4 ${
                starredOnly ? 'fill-amber-300 text-amber-300' : ''
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((m) => !m)}
            aria-label="Chat options"
            className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-2 w-52 bg-white dark:bg-[#233138] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-[#2A3942] rounded-xl shadow-xl py-1 z-40">
              <button
                type="button"
                onClick={() => {
                  onTogglePinRoom(room.id);
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-semibold hover:bg-slate-100 dark:hover:bg-[#2A3942] flex items-center gap-2.5 cursor-pointer"
              >
                <Pin className="w-4 h-4" />
                <span>{isPinned ? 'Unpin chat' : 'Pin chat to top'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleMuteRoom(room.id);
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-semibold hover:bg-slate-100 dark:hover:bg-[#2A3942] flex items-center gap-2.5 cursor-pointer"
              >
                <BellOff className="w-4 h-4" />
                <span>{isMuted ? 'Unmute notifications' : 'Mute notifications'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleArchiveRoom(room.id);
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-semibold hover:bg-slate-100 dark:hover:bg-[#2A3942] flex items-center gap-2.5 cursor-pointer"
              >
                <Archive className="w-4 h-4" />
                <span>{isArchived ? 'Unarchive chat' : 'Archive chat'}</span>
              </button>
              <button
                type="button"
                onClick={handleExportChatTxt}
                className="w-full px-3.5 py-2 text-left text-xs font-semibold hover:bg-slate-100 dark:hover:bg-[#2A3942] flex items-center gap-2.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export chat (.txt)</span>
              </button>
              {otherPeer && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleBlockUser(otherPeer.id);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2.5 cursor-pointer"
                >
                  <Ban className="w-4 h-4" />
                  <span>{isPeerBlocked ? 'Unblock contact' : 'Block contact'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Unsaved Peer Quick-Save Banner */}
      {otherPeer && !savedPeerContact && (
        <div className="relative z-20 px-4 py-2 bg-emerald-50/95 dark:bg-[#182229] border-b border-emerald-200/70 dark:border-[#2A3942] flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-700 dark:text-slate-200 truncate">
            Number <strong>{otherPeer.phone}</strong> is not saved in your Contacts yet.
          </span>
          <button
            type="button"
            onClick={() => onOpenAddContact(otherPeer.name, otherPeer.phone)}
            className={`px-3 py-1 rounded-lg ${theme.accentBg} text-white font-semibold shrink-0 cursor-pointer flex items-center gap-1`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Save Number</span>
          </button>
        </div>
      )}

      {/* In-Chat Search Bar */}
      {inChatSearchOpen && (
        <div className="relative z-20 px-4 py-2 bg-white dark:bg-[#202C33] border-b border-slate-200 dark:border-[#2A3942] flex items-center gap-2">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={inChatQuery}
            onChange={(e) => setInChatQuery(e.target.value)}
            placeholder="Search messages in this chat..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
          />
          <span className="text-xs text-slate-400 tabular-nums">
            {visibleMessages.length} found
          </span>
          <button
            type="button"
            onClick={() => {
              setInChatSearchOpen(false);
              setInChatQuery('');
            }}
            className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Messages Feed */}
      <div className="relative z-10 flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-2.5">
        {visibleMessages.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="bg-white/90 dark:bg-[#202C33]/95 backdrop-blur-xs px-5 py-4 rounded-2xl text-center max-w-sm shadow-xs border border-slate-200/60 dark:border-white/5">
              <p className="font-display font-bold text-sm text-slate-900 dark:text-slate-100">
                {starredOnly
                  ? 'No starred messages yet'
                  : inChatQuery
                  ? 'No matching messages found'
                  : `Welcome to ${displayTitle}`}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {starredOnly
                  ? 'Tap the star icon on any message to save it here.'
                  : inChatQuery
                  ? 'Try another search term.'
                  : 'Send a text, voice note, photo, video, location, or poll to get started.'}
              </p>
            </div>
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const isMe = msg.senderId === me.id;
            const sender = users.find((u) => u.id === msg.senderId);
            const quoted = msg.replyToId
              ? room.messages.find((m) => m.id === msg.replyToId)
              : null;
            const isReadByOthers =
              settings.readReceipts &&
              room.memberIds.some((id) => id !== me.id && msg.readBy.includes(id));
            const isStarred = msg.starredBy.includes(me.id);
            const reactionEntries = Object.entries(msg.reactions || {});

            return (
              <div
                key={msg.id}
                className={`flex flex-col group ${isMe ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`relative max-w-[85%] sm:max-w-[68%] ${bubbleRadiusClass} px-3.5 py-2 shadow-xs ${
                    isMe
                      ? `${theme.outgoingBubble} ${theme.outgoingText} rounded-tr-xs`
                      : 'bg-white dark:bg-[#202C33] text-slate-900 dark:text-slate-100 rounded-tl-xs'
                  }`}
                >
                  {!isMe && room.type !== 'direct' && (
                    <p className={`text-xs font-bold mb-1 ${theme.accentText}`}>
                      {sender?.name || 'Member'}
                    </p>
                  )}

                  {quoted && (
                    <div className="mb-1.5 px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-white/10 text-xs">
                      <p className="font-semibold opacity-80">
                        {users.find((u) => u.id === quoted.senderId)?.name || 'Message'}
                      </p>
                      <p className="truncate opacity-75">
                        {quoted.text || quoted.pollQuestion || quoted.type}
                      </p>
                    </div>
                  )}

                  {msg.deleted ? (
                    <p className="text-xs italic opacity-70">{msg.text}</p>
                  ) : editingMsg?.id === msg.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (editDraft.trim()) {
                          onEditMessage(room.id, msg.id, editDraft.trim());
                        }
                        setEditingMsg(null);
                      }}
                      className="flex items-center gap-2 min-w-[220px]"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="flex-1 px-2.5 py-1 rounded-lg bg-white/80 dark:bg-black/30 text-sm text-slate-900 dark:text-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1 rounded-lg bg-[#00A884] text-white text-xs font-semibold cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingMsg(null)}
                        className="text-xs opacity-75 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <>
                      {msg.type === 'image' && msg.mediaUrl && (
                        <button
                          type="button"
                          onClick={() => setLightboxUrl(resolveAsset(msg.mediaUrl!))}
                          className="block mb-1.5 rounded-xl overflow-hidden cursor-pointer"
                        >
                          <img
                            src={resolveAsset(msg.mediaUrl)}
                            alt={msg.text || 'Shared photo'}
                            referrerPolicy="no-referrer"
                            className="max-h-80 w-auto rounded-xl object-cover"
                          />
                        </button>
                      )}

                      {msg.type === 'video' && msg.mediaUrl && (
                        <div className="mb-1.5 rounded-xl overflow-hidden bg-black">
                          <video
                            src={resolveAsset(msg.mediaUrl)}
                            controls
                            playsInline
                            className="max-h-80 w-full rounded-xl"
                          />
                        </div>
                      )}

                      {msg.type === 'audio' && msg.mediaUrl && (
                        <VoiceMessagePlayer
                          src={resolveAsset(msg.mediaUrl)}
                          durationSec={msg.durationSec}
                          waveform={msg.waveform}
                          isMe={isMe}
                        />
                      )}

                      {msg.type === 'file' && msg.mediaUrl && (
                        <a
                          href={resolveAsset(msg.mediaUrl)}
                          download={msg.fileName || 'file'}
                          className="flex items-center gap-3 p-2.5 rounded-xl bg-black/5 dark:bg-white/10 hover:bg-black/10 transition-colors mb-1"
                        >
                          <FileText className="w-7 h-7 text-[#00A884] shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold truncate">
                              {msg.fileName || 'Attachment'}
                            </p>
                            <p className="text-[11px] opacity-70 tabular-nums">
                              {formatBytes(msg.fileSize)}
                            </p>
                          </div>
                          <Download className="w-4 h-4 shrink-0 opacity-75" />
                        </a>
                      )}

                      {msg.type === 'location' && msg.location && (
                        <a
                          href={`https://maps.google.com/?q=${msg.location.lat},${msg.location.lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-3 p-3 rounded-xl bg-black/5 dark:bg-white/10 hover:bg-black/10 transition-colors mb-1 min-w-[210px]"
                        >
                          <span className="w-9 h-9 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0">
                            <MapPin className="w-5 h-5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">
                              {msg.location.label}
                            </p>
                            <p className="text-[11px] opacity-75 tabular-nums">
                              {msg.location.lat.toFixed(4)}, {msg.location.lng.toFixed(4)} · Open Map
                            </p>
                          </div>
                        </a>
                      )}

                      {msg.type === 'contact' && msg.sharedContact && (
                        <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-black/5 dark:bg-white/10 mb-1 min-w-[220px]">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar
                              name={msg.sharedContact.name}
                              src={msg.sharedContact.avatar}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold truncate">
                                {msg.sharedContact.name}
                              </p>
                              <p className="text-[11px] opacity-75 truncate">
                                {msg.sharedContact.phone}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenDirectChat(msg.sharedContact!.id)}
                            className={`px-2.5 py-1 rounded-lg ${theme.accentBg} text-white text-[11px] font-semibold cursor-pointer shrink-0`}
                          >
                            Message
                          </button>
                        </div>
                      )}

                      {msg.type === 'poll' && msg.pollOptions && (
                        <div className="min-w-[230px] sm:min-w-[280px] space-y-2 py-1">
                          <p className="font-semibold text-sm">{msg.pollQuestion}</p>
                          <div className="space-y-1.5">
                            {msg.pollOptions.map((opt) => {
                              const totalVotes = msg.pollOptions!.reduce(
                                (sum, o) => sum + o.votes.length,
                                0
                              );
                              const pct =
                                totalVotes > 0
                                  ? Math.round((opt.votes.length / totalVotes) * 100)
                                  : 0;
                              const votedByMe = opt.votes.includes(me.id);

                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => onVotePoll(room.id, msg.id, opt.id)}
                                  className={`w-full text-left p-2 rounded-lg border transition-colors cursor-pointer relative overflow-hidden ${
                                    votedByMe
                                      ? 'border-[#00A884] bg-[#00A884]/10'
                                      : 'border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5'
                                  }`}
                                >
                                  <div
                                    style={{ width: `${pct}%` }}
                                    className="absolute inset-y-0 left-0 bg-[#00A884]/20 transition-all duration-200"
                                  />
                                  <div className="relative z-10 flex items-center justify-between gap-2 text-xs font-medium">
                                    <span>{opt.text}</span>
                                    <span className="tabular-nums font-semibold">
                                      {opt.votes.length} ({pct}%)
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {msg.type === 'sticker' && (
                        <div className="px-4 py-3 rounded-xl bg-gradient-to-br from-emerald-500 via-teal-500 to-sky-500 text-white font-display font-bold text-lg text-center shadow-sm">
                          {msg.text}
                        </div>
                      )}

                      {msg.type !== 'sticker' && msg.type !== 'file' && msg.text && (
                        <p
                          className={`${fontSizeClass} leading-relaxed whitespace-pre-wrap break-words`}
                        >
                          {msg.text}
                        </p>
                      )}
                    </>
                  )}

                  <div className="flex items-center justify-end gap-1.5 mt-1 text-[10px] opacity-70 tabular-nums">
                    {msg.edited && <span>Edited</span>}
                    {msg.expiresAt && <Timer className="w-3 h-3" />}
                    {isStarred && <Star className="w-3 h-3 fill-amber-400 text-amber-400" />}
                    <span>{formatTime(msg.createdAt)}</span>
                    {isMe &&
                      (isReadByOthers ? (
                        <CheckCheck className="w-3.5 h-3.5 text-sky-500" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      ))}
                  </div>

                  {!msg.deleted && (
                    <div
                      className={`hidden group-hover:flex items-center gap-0.5 absolute -top-8 ${
                        isMe ? 'right-0' : 'left-0'
                      } bg-white dark:bg-[#233138] border border-slate-200 dark:border-[#2A3942] rounded-full shadow-lg px-1.5 py-1 z-20`}
                    >
                      {REACTION_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => onReact(room.id, msg.id, emoji)}
                          className="w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-[#374248] text-sm flex items-center justify-center cursor-pointer"
                        >
                          {emoji}
                        </button>
                      ))}
                      <span className="w-px h-4 bg-slate-200 dark:bg-slate-600 mx-0.5" />
                      <button
                        type="button"
                        onClick={() => setReplyTo(msg)}
                        title="Reply"
                        className="w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-[#374248] flex items-center justify-center text-slate-600 dark:text-slate-200 cursor-pointer"
                      >
                        <Reply className="w-3.5 h-3.5" />
                      </button>
                      {isMe && msg.type === 'text' && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMsg(msg);
                            setEditDraft(msg.text);
                          }}
                          title="Edit message"
                          className="w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-[#374248] flex items-center justify-center text-slate-600 dark:text-slate-200 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setForwardMsg(msg)}
                        title="Forward"
                        className="w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-[#374248] flex items-center justify-center text-slate-600 dark:text-slate-200 cursor-pointer"
                      >
                        <Forward className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onStar(room.id, msg.id)}
                        title="Star message"
                        className="w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-[#374248] flex items-center justify-center text-amber-500 cursor-pointer"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${isStarred ? 'fill-amber-500' : ''}`}
                        />
                      </button>
                      {isMe && (
                        <button
                          type="button"
                          onClick={() => onDelete(room.id, msg.id)}
                          title="Delete for everyone"
                          className="w-6 h-6 rounded-full hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {reactionEntries.length > 0 && (
                  <div className="flex items-center gap-1 mt-0.5 px-1">
                    {reactionEntries.map(([emoji, userIds]) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => onReact(room.id, msg.id, emoji)}
                        className="px-1.5 py-0.5 rounded-full bg-white dark:bg-[#202C33] border border-slate-200 dark:border-[#2A3942] text-xs shadow-2xs flex items-center gap-1 cursor-pointer"
                      >
                        <span>{emoji}</span>
                        <span className="tabular-nums text-[10px] text-slate-600 dark:text-slate-300">
                          {userIds.length}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {(uploading || uploadError) && (
        <div className="relative z-20 px-4 py-2 bg-white/95 dark:bg-[#202C33] border-t border-slate-200 dark:border-[#2A3942] text-xs flex items-center justify-between">
          <span
            className={
              uploadError ? 'text-rose-600 font-medium' : 'text-emerald-600 font-medium'
            }
          >
            {uploadError || 'Uploading media...'}
          </span>
          {uploadError && (
            <button
              type="button"
              onClick={() => setUploadError('')}
              className="text-slate-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {replyTo && (
        <div className="relative z-20 px-4 py-2 bg-white dark:bg-[#202C33] border-t border-slate-200 dark:border-[#2A3942] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className={`text-xs font-bold ${theme.accentText}`}>
              Replying to {users.find((u) => u.id === replyTo.senderId)?.name || 'Message'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {replyTo.text || replyTo.pollQuestion || replyTo.type}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setReplyTo(null)}
            aria-label="Cancel reply"
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {emojiOpen && (
        <div className="relative z-20 px-4 py-3 bg-white dark:bg-[#202C33] border-t border-slate-200 dark:border-[#2A3942] space-y-2.5">
          <div className="flex flex-wrap gap-2">
            {QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setText((t) => t + em)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-[#2A3942] text-lg cursor-pointer"
              >
                {em}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
            {STICKERS.map((sticker) => (
              <button
                key={sticker}
                type="button"
                onClick={() => {
                  onSendMessage({ roomId: room.id, type: 'sticker', text: sticker });
                  setEmojiOpen(false);
                }}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
              >
                {sticker}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Hidden File Inputs */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) uploadAndSend(f, 'image');
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) uploadAndSend(f, 'video');
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={fileInputRef}
        type="file"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) uploadAndSend(f, 'file');
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Composer Bar */}
      <footer className="relative z-20 px-3 sm:px-4 py-2.5 bg-[#F0F2F5] dark:bg-[#202C33] border-t border-slate-200 dark:border-[#2A3942]">
        {isPeerBlocked ? (
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300">
            <span>You blocked this contact. Unblock to send messages.</span>
            {otherPeer && (
              <button
                type="button"
                onClick={() => onToggleBlockUser(otherPeer.id)}
                className="font-semibold underline cursor-pointer"
              >
                Unblock
              </button>
            )}
          </div>
        ) : isRecording ? (
          <div className="flex items-center justify-between gap-3 h-11 px-3 rounded-2xl bg-white dark:bg-[#2A3942]">
            <div className="flex items-center gap-2.5 text-rose-600 font-semibold text-sm tabular-nums">
              <Mic className="w-5 h-5" />
              <span>Recording {recordSec}s...</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => stopVoiceRecording(true)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => stopVoiceRecording(false)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white ${theme.accentBg} cursor-pointer flex items-center gap-1.5`}
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Voice</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="relative">
            {attachOpen && (
              <div className="absolute bottom-full left-0 mb-2.5 bg-white dark:bg-[#233138] border border-slate-200 dark:border-[#2A3942] rounded-2xl shadow-xl p-2 grid grid-cols-2 gap-1.5 w-64 z-30">
                <button
                  type="button"
                  onClick={() => {
                    setAttachOpen(false);
                    photoInputRef.current?.click();
                  }}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-[#2A3942] text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4 text-emerald-600" />
                  <span>Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttachOpen(false);
                    videoInputRef.current?.click();
                  }}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-[#2A3942] text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <Film className="w-4 h-4 text-rose-500" />
                  <span>Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttachOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-[#2A3942] text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-sky-600" />
                  <span>Document</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttachOpen(false);
                    setPollOpen(true);
                  }}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-[#2A3942] text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <BarChart3 className="w-4 h-4 text-amber-500" />
                  <span>Poll</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareLocation}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-[#2A3942] text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <MapPin className="w-4 h-4 text-rose-600" />
                  <span>Location</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttachOpen(false);
                    setContactModalOpen(true);
                  }}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-[#2A3942] text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 text-violet-600" />
                  <span>Contact</span>
                </button>
              </div>
            )}

            <form onSubmit={handleSendText} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEmojiOpen((o) => !o)}
                aria-label="Emojis and stickers"
                className="w-10 h-10 rounded-full hover:bg-slate-200 dark:hover:bg-[#2A3942] text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Smile className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => setAttachOpen((o) => !o)}
                aria-label="Attach media, location, contact, or poll"
                className="w-10 h-10 rounded-full hover:bg-slate-200 dark:hover:bg-[#2A3942] text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Paperclip className="w-5 h-5" />
              </button>

              <input
                type="text"
                value={text}
                onChange={(e) => handleTextChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && settings.enterToSend) {
                    e.preventDefault();
                    handleSendText();
                  }
                }}
                placeholder="Type a message..."
                aria-label="Message input"
                className="flex-1 h-10 px-4 rounded-2xl bg-white dark:bg-[#2A3942] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00A884]"
              />

              {text.trim() ? (
                <button
                  type="submit"
                  aria-label="Send message"
                  className={`w-10 h-10 rounded-full ${theme.accentBg} text-white flex items-center justify-center shrink-0 cursor-pointer shadow-sm`}
                >
                  <Send className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startVoiceRecording}
                  aria-label="Record voice note"
                  title="Record voice note"
                  className={`w-10 h-10 rounded-full ${theme.accentBg} text-white flex items-center justify-center shrink-0 cursor-pointer shadow-sm`}
                >
                  <Mic className="w-5 h-5" />
                </button>
              )}
            </form>
          </div>
        )}
      </footer>

      {/* Image Lightbox */}
      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Close photo"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Full size preview"
            className="max-w-full max-h-[88vh] rounded-xl object-contain"
          />
        </div>
      )}

      {/* Shared Media & Files Drawer */}
      {mediaDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg bg-white dark:bg-[#202C33] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
            <div
              className={`${theme.headerBg} text-white px-5 py-3.5 flex items-center justify-between`}
            >
              <h3 className="font-display font-bold text-base">
                Shared Media & Files
              </h3>
              <button
                type="button"
                onClick={() => setMediaDrawerOpen(false)}
                className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 border-b border-slate-200 dark:border-[#2A3942] grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'photos', label: `Photos (${sharedPhotos.length})` },
                  { id: 'videos', label: `Videos (${sharedVideos.length})` },
                  { id: 'audio', label: `Voice (${sharedAudio.length})` },
                  { id: 'docs', label: `Docs (${sharedDocs.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setMediaTab(t.id)}
                  className={`py-1.5 px-2 rounded-lg text-xs font-semibold cursor-pointer truncate ${
                    mediaTab === t.id
                      ? `${theme.accentBg} text-white`
                      : 'bg-slate-100 dark:bg-[#2A3942] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {mediaTab === 'photos' &&
                (sharedPhotos.length === 0 ? (
                  <p className="text-center text-sm text-slate-500 py-8">
                    No shared photos yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {sharedPhotos.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setMediaDrawerOpen(false);
                          setLightboxUrl(resolveAsset(m.mediaUrl!));
                        }}
                        className="aspect-square rounded-lg overflow-hidden bg-slate-900 cursor-pointer"
                      >
                        <img
                          src={resolveAsset(m.mediaUrl)}
                          alt="Shared media"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                ))}

              {mediaTab === 'videos' &&
                (sharedVideos.length === 0 ? (
                  <p className="text-center text-sm text-slate-500 py-8">
                    No shared videos yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {sharedVideos.map((m) => (
                      <video
                        key={m.id}
                        src={resolveAsset(m.mediaUrl)}
                        controls
                        className="w-full rounded-xl bg-black max-h-60"
                      />
                    ))}
                  </div>
                ))}

              {mediaTab === 'audio' &&
                (sharedAudio.length === 0 ? (
                  <p className="text-center text-sm text-slate-500 py-8">
                    No voice notes yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {sharedAudio.map((m) => (
                      <div
                        key={m.id}
                        className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#2A3942]"
                      >
                        <VoiceMessagePlayer
                          src={resolveAsset(m.mediaUrl!)}
                          durationSec={m.durationSec}
                          waveform={m.waveform}
                          isMe={m.senderId === me.id}
                        />
                      </div>
                    ))}
                  </div>
                ))}

              {mediaTab === 'docs' &&
                (sharedDocs.length === 0 ? (
                  <p className="text-center text-sm text-slate-500 py-8">
                    No documents yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {sharedDocs.map((m) => (
                      <a
                        key={m.id}
                        href={resolveAsset(m.mediaUrl)}
                        download={m.fileName || 'file'}
                        className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-[#2A3942] hover:bg-slate-50 dark:hover:bg-[#2A3942]"
                      >
                        <span className="text-xs font-semibold truncate">
                          {m.fileName || 'Document'}
                        </span>
                        <Download className="w-4 h-4 text-[#00A884] shrink-0" />
                      </a>
                    ))}
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Share Contact Modal */}
      {contactModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm bg-white dark:bg-[#202C33] rounded-2xl shadow-2xl overflow-hidden">
            <div
              className={`${theme.headerBg} text-white px-5 py-3.5 flex items-center justify-between`}
            >
              <h3 className="font-display font-bold text-base">Share Contact</h3>
              <button
                type="button"
                onClick={() => setContactModalOpen(false)}
                className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-[#2A3942]">
              {users.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    onSendMessage({
                      roomId: room.id,
                      type: 'contact',
                      text: '',
                      sharedContact: {
                        id: u.id,
                        name: u.name,
                        phone: u.phone,
                        avatar: u.avatar,
                      },
                    });
                    setContactModalOpen(false);
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-[#2A3942] text-left cursor-pointer"
                >
                  <Avatar name={u.name} src={u.avatar} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {u.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {u.phone}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Create Poll Modal */}
      {pollOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#202C33] rounded-2xl shadow-2xl overflow-hidden">
            <div
              className={`${theme.headerBg} text-white px-5 py-3.5 flex items-center justify-between`}
            >
              <h3 className="font-display font-bold text-base">Create Live Poll</h3>
              <button
                type="button"
                onClick={() => setPollOpen(false)}
                className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreatePoll} className="p-5 space-y-3">
              <input
                type="text"
                required
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Ask a question..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-[#2A3942] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00A884]"
              />
              {pollOptions.map((opt, idx) => (
                <input
                  key={idx}
                  type="text"
                  required={idx < 2}
                  value={opt}
                  onChange={(e) =>
                    setPollOptions((prev) =>
                      prev.map((v, i) => (i === idx ? e.target.value : v))
                    )
                  }
                  placeholder={`Option ${idx + 1}`}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#2A3942] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00A884]"
                />
              ))}
              {pollOptions.length < 5 && (
                <button
                  type="button"
                  onClick={() => setPollOptions((p) => [...p, ''])}
                  className={`text-xs font-semibold ${theme.accentText} flex items-center gap-1 cursor-pointer`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add option</span>
                </button>
              )}
              <button
                type="submit"
                className={`w-full py-2.5 rounded-xl ${theme.accentBg} text-white text-sm font-semibold cursor-pointer`}
              >
                Send Poll
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Forward Message Modal */}
      {forwardMsg && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm bg-white dark:bg-[#202C33] rounded-2xl shadow-2xl overflow-hidden">
            <div
              className={`${theme.headerBg} text-white px-5 py-3.5 flex items-center justify-between`}
            >
              <h3 className="font-display font-bold text-base">Forward message to...</h3>
              <button
                type="button"
                onClick={() => setForwardMsg(null)}
                className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-[#2A3942]">
              {allRooms.map((targetRoom) => (
                <button
                  key={targetRoom.id}
                  type="button"
                  onClick={() => {
                    onSendMessage({
                      roomId: targetRoom.id,
                      type: forwardMsg.type,
                      text: forwardMsg.text,
                      mediaUrl: forwardMsg.mediaUrl,
                      fileName: forwardMsg.fileName,
                      fileSize: forwardMsg.fileSize,
                      durationSec: forwardMsg.durationSec,
                      waveform: forwardMsg.waveform,
                      location: forwardMsg.location,
                      sharedContact: forwardMsg.sharedContact,
                    });
                    setForwardMsg(null);
                  }}
                  className="w-full px-4 py-3 text-left text-sm font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#2A3942] cursor-pointer"
                >
                  {targetRoom.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
