import { useCallback, useEffect, useRef, useState } from 'react';
import { CircleDot, Lock, MessageCircle, Palette, Phone, Settings } from 'lucide-react';
import {
  apiUrl,
  buildWsUrl,
  getStandaloneSnapshot,
  isFileProtocol,
  resolveAsset,
} from './api';
import { AddContactModal } from './components/AddContactModal';
import { CallOverlay } from './components/CallOverlay';
import { CallsPanel } from './components/CallsPanel';
import { ChatSidebar } from './components/ChatSidebar';
import { ChatWindow } from './components/ChatWindow';
import { GroupModal } from './components/GroupModal';
import { JoinScreen } from './components/JoinScreen';
import { ProfileModal } from './components/ProfileModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallControls';
import { SettingsPanel } from './components/SettingsPanel';
import { StatusPanel } from './components/StatusPanel';
import { ThemesPanel } from './components/ThemesPanel';
import { CHAT_THEMES, COMMUNITY_AVATAR, DEFAULT_USER_SETTINGS } from './themes';
import {
  ActiveCallState,
  AppTab,
  CallRecord,
  ChatMessage,
  ChatRoom,
  ChatThemeId,
  LocationPayload,
  SavedContact,
  SharedContactPayload,
  StatusItem,
  User,
  UserSettings,
} from './types';

function playSoftChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
    setTimeout(() => ctx.close().catch(() => {}), 350);
  } catch {
    // Ignore audio context restrictions
  }
}

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [me, setMe] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [contacts, setContacts] = useState<SavedContact[]>([]);
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [statuses, setStatuses] = useState<StatusItem[]>([]);
  const [calls, setCalls] = useState<CallRecord[]>([]);

  const [activeTab, setActiveTab] = useState<AppTab>('chats');
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const [themeId, setThemeId] = useState<ChatThemeId>('bhit-emerald');
  const [darkMode, setDarkMode] = useState(false);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_USER_SETTINGS);

  const [appLocked, setAppLocked] = useState(false);
  const [unlockDraft, setUnlockDraft] = useState('');
  const [unlockError, setUnlockError] = useState('');

  const [addContactDraft, setAddContactDraft] = useState<{
    name: string;
    phone: string;
  } | null>(null);
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [offlineSnapshotMode, setOfflineSnapshotMode] = useState(false);

  const [typingByRoom, setTypingByRoom] = useState<
    Record<string, Record<string, 'typing' | 'recording' | 'idle'>>
  >({});

  const [activeCall, setActiveCall] = useState<ActiveCallState | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [callMediaError, setCallMediaError] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pendingOfferRef = useRef<{
    callId: string;
    fromUserId: string;
    mode: 'voice' | 'video';
    sdp: RTCSessionDescriptionInit;
  } | null>(null);
  const activeCallRef = useRef<ActiveCallState | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const settingsRef = useRef<UserSettings>(settings);
  const meRef = useRef<User | null>(me);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    meRef.current = me;
  }, [me]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  const theme = CHAT_THEMES[themeId];

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleArraySetting = useCallback(
    (
      key: 'pinnedRoomIds' | 'mutedRoomIds' | 'archivedRoomIds' | 'blockedUserIds',
      id: string
    ) => {
      setSettings((prev) => {
        const list = prev[key];
        const next = list.includes(id)
          ? list.filter((x) => x !== id)
          : [...list, id];
        return { ...prev, [key]: next };
      });
    },
    []
  );

  const cleanupMediaAndPc = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      setLocalStream(null);
    }
    setRemoteStream(null);
    setMicMuted(false);
    setCameraOff(false);
    setCallMediaError('');
    pendingOfferRef.current = null;
  }, []);

  const sendWs = useCallback((event: string, data: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ event, data }));
    }
  }, []);

  const createPeerConnection = useCallback(
    (targetUserId: string, callId: string) => {
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          sendWs('call:ice', {
            targetUserId,
            callId,
            candidate: e.candidate,
          });
        }
      };

      pc.ontrack = (e) => {
        if (e.streams && e.streams[0]) {
          setRemoteStream(e.streams[0]);
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setActiveCall((prev) =>
            prev
              ? {
                  ...prev,
                  status: 'connected',
                  startedAt: prev.startedAt || Date.now(),
                }
              : null
          );
        }
      };

      pcRef.current = pc;
      return pc;
    },
    [sendWs]
  );

  const openOfflineSnapshot = useCallback(() => {
    const snap = getStandaloneSnapshot();
    if (!snap) return;
    setToken('__offline_snapshot__');
    setMe(snap.me);
    setUsers(snap.users);
    setContacts(snap.contacts || []);
    setRooms(snap.rooms);
    setStatuses(snap.statuses || []);
    setCalls(snap.calls || []);
    setActiveRoomId((prev) => prev || snap.rooms[0]?.id || null);
    setOfflineSnapshotMode(true);
  }, []);

  useEffect(() => {
    if (!token && isFileProtocol() && getStandaloneSnapshot()) {
      openOfflineSnapshot();
    }
  }, [token, openOfflineSnapshot]);

  useEffect(() => {
    if (!token || !me?.id || token === '__offline_snapshot__') return;

    let cancelled = false;
    let reconnectTimer: number | null = null;

    const loadBootstrap = async () => {
      try {
        const res = await fetch(apiUrl('/api/bootstrap'), {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          me: User;
          users: User[];
          contacts?: SavedContact[];
          rooms: ChatRoom[];
          statuses: StatusItem[];
          calls: CallRecord[];
        };
        if (cancelled) return;
        setMe(data.me);
        setUsers(data.users);
        setContacts(data.contacts || []);
        setRooms(data.rooms);
        setStatuses(data.statuses);
        setCalls(data.calls);
        setActiveRoomId((prev) => prev || data.rooms[0]?.id || null);
      } catch {
        // Ignore transient bootstrap errors
      }
    };

    const connectWs = () => {
      if (cancelled) return;
      const ws = new WebSocket(buildWsUrl(token));
      wsRef.current = ws;

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            event: string;
            data: unknown;
          };

          if (msg.event === 'user:joined' || msg.event === 'user:updated') {
            const u = msg.data as User;
            setUsers((prev) => {
              const exists = prev.some((x) => x.id === u.id);
              return exists ? prev.map((x) => (x.id === u.id ? u : x)) : [...prev, u];
            });
          } else if (msg.event === 'contacts:updated') {
            const payload = msg.data as {
              contacts?: SavedContact[];
              user?: User;
            };
            if (Array.isArray(payload.contacts)) {
              setContacts(payload.contacts);
            }
            if (payload.user) {
              const joined = payload.user;
              setUsers((prev) => {
                const exists = prev.some((x) => x.id === joined.id);
                return exists
                  ? prev.map((x) => (x.id === joined.id ? joined : x))
                  : [...prev, joined];
              });
            }
          } else if (msg.event === 'presence:update') {
            const p = msg.data as { userId: string; online: boolean; lastSeen: string };
            setUsers((prev) =>
              prev.map((u) =>
                u.id === p.userId ? { ...u, online: p.online, lastSeen: p.lastSeen } : u
              )
            );
          } else if (msg.event === 'room:created' || msg.event === 'room:updated') {
            const r = msg.data as ChatRoom;
            setRooms((prev) => {
              const exists = prev.some((x) => x.id === r.id);
              return exists ? prev.map((x) => (x.id === r.id ? r : x)) : [r, ...prev];
            });
          } else if (msg.event === 'message:new') {
            const m = msg.data as ChatMessage;
            const curSettings = settingsRef.current;
            if (curSettings.blockedUserIds.includes(m.senderId)) return;

            setRooms((prev) =>
              prev.map((r) => {
                if (r.id !== m.roomId) return r;
                if (r.messages.some((existing) => existing.id === m.id)) return r;
                return { ...r, messages: [...r.messages, m] };
              })
            );

            if (
              m.senderId !== meRef.current?.id &&
              curSettings.soundEffects &&
              !curSettings.mutedRoomIds.includes(m.roomId)
            ) {
              playSoftChime();
            }
          } else if (msg.event === 'message:updated') {
            const updated = msg.data as ChatMessage;
            setRooms((prev) =>
              prev.map((r) =>
                r.id === updated.roomId
                  ? {
                      ...r,
                      messages: r.messages.map((m) =>
                        m.id === updated.id ? updated : m
                      ),
                    }
                  : r
              )
            );
          } else if (msg.event === 'room:read') {
            const info = msg.data as { roomId: string; userId: string };
            setRooms((prev) =>
              prev.map((r) =>
                r.id === info.roomId
                  ? {
                      ...r,
                      messages: r.messages.map((m) =>
                        m.readBy.includes(info.userId)
                          ? m
                          : { ...m, readBy: [...m.readBy, info.userId] }
                      ),
                    }
                  : r
              )
            );
          } else if (msg.event === 'typing:update') {
            const t = msg.data as {
              roomId: string;
              userId: string;
              state: 'typing' | 'recording' | 'idle';
            };
            setTypingByRoom((prev) => ({
              ...prev,
              [t.roomId]: {
                ...(prev[t.roomId] || {}),
                [t.userId]: t.state,
              },
            }));
          } else if (msg.event === 'status:new') {
            const st = msg.data as StatusItem;
            setStatuses((prev) =>
              prev.some((x) => x.id === st.id) ? prev : [st, ...prev]
            );
          } else if (msg.event === 'call:logged') {
            const rec = msg.data as CallRecord;
            setCalls((prev) => {
              const exists = prev.some((c) => c.id === rec.id);
              return exists ? prev.map((c) => (c.id === rec.id ? rec : c)) : [rec, ...prev];
            });
          } else if (msg.event === 'call:offer') {
            const offerData = msg.data as {
              callId: string;
              fromUserId: string;
              mode: 'voice' | 'video';
              sdp: RTCSessionDescriptionInit;
            };
            if (settingsRef.current.blockedUserIds.includes(offerData.fromUserId)) return;
            pendingOfferRef.current = offerData;
            setUsers((latestUsers) => {
              const caller = latestUsers.find((u) => u.id === offerData.fromUserId) || {
                id: offerData.fromUserId,
                name: 'MTA Contact',
                phone: '',
                about: '',
                avatar: '',
                online: true,
                lastSeen: new Date().toISOString(),
              };
              setActiveCall({
                callId: offerData.callId,
                peerUser: caller,
                mode: offerData.mode,
                direction: 'incoming',
                status: 'ringing',
              });
              return latestUsers;
            });
          } else if (msg.event === 'call:answer') {
            const ansData = msg.data as { sdp: RTCSessionDescriptionInit };
            if (pcRef.current && ansData.sdp) {
              await pcRef.current.setRemoteDescription(
                new RTCSessionDescription(ansData.sdp)
              );
              setActiveCall((prev) =>
                prev
                  ? {
                      ...prev,
                      status: 'connected',
                      startedAt: prev.startedAt || Date.now(),
                    }
                  : null
              );
            }
          } else if (msg.event === 'call:ice') {
            const iceData = msg.data as { candidate: RTCIceCandidateInit };
            if (pcRef.current && iceData.candidate) {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(iceData.candidate));
            }
          } else if (msg.event === 'call:reject' || msg.event === 'call:end') {
            cleanupMediaAndPc();
            setActiveCall(null);
          }
        } catch {
          // Ignore malformed WS events
        }
      };

      ws.onclose = () => {
        if (!cancelled) {
          reconnectTimer = window.setTimeout(() => {
            loadBootstrap();
            connectWs();
          }, 2000);
        }
      };
    };

    loadBootstrap();
    connectWs();

    return () => {
      cancelled = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [token, me?.id, cleanupMediaAndPc]);

  useEffect(() => {
    if (!activeRoomId || !me || !settings.readReceipts) return;
    const room = rooms.find((r) => r.id === activeRoomId);
    if (!room) return;
    const hasUnread = room.messages.some(
      (m) => m.senderId !== me.id && !m.readBy.includes(me.id)
    );
    if (hasUnread) {
      sendWs('message:read', { roomId: activeRoomId });
    }
  }, [activeRoomId, rooms, me, settings.readReceipts, sendWs]);

  const handleStartCall = async (peer: User, mode: 'voice' | 'video') => {
    const callId = `call_${Date.now()}`;
    setCallMediaError('');
    setActiveCall({
      callId,
      peerUser: peer,
      mode,
      direction: 'outgoing',
      status: 'ringing',
    });

    const pc = createPeerConnection(peer.id, callId);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: mode === 'video',
      });
      setLocalStream(stream);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    } catch {
      setCallMediaError(
        'Microphone/camera permission unavailable — signaling call without local media.'
      );
    }

    const offer = await pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: mode === 'video',
    });
    await pc.setLocalDescription(offer);
    sendWs('call:offer', {
      targetUserId: peer.id,
      callId,
      mode,
      sdp: offer,
    });
  };

  const handleAcceptCall = async () => {
    const offerInfo = pendingOfferRef.current;
    const call = activeCallRef.current;
    if (!offerInfo || !call) return;

    setActiveCall((prev) => (prev ? { ...prev, status: 'connecting' } : null));
    const pc = createPeerConnection(offerInfo.fromUserId, offerInfo.callId);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: offerInfo.mode === 'video',
      });
      setLocalStream(stream);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    } catch {
      setCallMediaError('Microphone/camera unavailable — audio receive only.');
    }

    await pc.setRemoteDescription(new RTCSessionDescription(offerInfo.sdp));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    sendWs('call:answer', {
      targetUserId: offerInfo.fromUserId,
      callId: offerInfo.callId,
      sdp: answer,
    });

    setActiveCall((prev) =>
      prev ? { ...prev, status: 'connected', startedAt: Date.now() } : null
    );
  };

  const handleRejectCall = () => {
    const call = activeCallRef.current;
    if (call) {
      sendWs('call:reject', {
        targetUserId: call.peerUser.id,
        callId: call.callId,
      });
    }
    cleanupMediaAndPc();
    setActiveCall(null);
  };

  const handleEndCall = () => {
    const call = activeCallRef.current;
    if (call) {
      const durationSec = call.startedAt
        ? Math.max(1, Math.round((Date.now() - call.startedAt) / 1000))
        : 0;
      sendWs('call:end', {
        targetUserId: call.peerUser.id,
        callId: call.callId,
        durationSec,
      });
    }
    cleanupMediaAndPc();
    setActiveCall(null);
  };

  const handleToggleMic = () => {
    if (!localStreamRef.current) return;
    const next = !micMuted;
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    setMicMuted(next);
  };

  const handleToggleCamera = () => {
    if (!localStreamRef.current) return;
    const next = !cameraOff;
    localStreamRef.current.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
    setCameraOff(next);
  };

  const handleStartDirectChat = async (targetUserId: string) => {
    if (!token || token === '__offline_snapshot__') {
      const existingRoom = rooms.find(
        (r) => r.type === 'direct' && r.memberIds.includes(targetUserId)
      );
      if (existingRoom) {
        setActiveRoomId(existingRoom.id);
        setActiveTab('chats');
        setMobileShowChat(true);
      }
      return;
    }
    const res = await fetch(apiUrl('/api/rooms/direct'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ targetUserId }),
    });
    const data = (await res.json()) as { room?: ChatRoom };
    if (res.ok && data.room) {
      setRooms((prev) =>
        prev.some((r) => r.id === data.room!.id) ? prev : [data.room!, ...prev]
      );
      setActiveRoomId(data.room.id);
      setActiveTab('chats');
      setMobileShowChat(true);
    }
  };

  const handleDeleteContact = async (contactId: string) => {
    if (!token || token === '__offline_snapshot__') return;
    const res = await fetch(apiUrl(`/api/contacts/${encodeURIComponent(contactId)}`), {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = (await res.json()) as { contacts?: SavedContact[] };
    if (res.ok && data.contacts) {
      setContacts(data.contacts);
    }
  };

  const handleCreateGroup = async (payload: {
    name: string;
    description: string;
    memberIds: string[];
    type: 'group' | 'channel';
  }) => {
    if (!token || token === '__offline_snapshot__') return;
    const res = await fetch(apiUrl('/api/rooms/group'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { room?: ChatRoom };
    if (res.ok && data.room) {
      setRooms((prev) =>
        prev.some((r) => r.id === data.room!.id) ? prev : [data.room!, ...prev]
      );
      setActiveRoomId(data.room.id);
      setActiveTab('chats');
      setMobileShowChat(true);
    }
  };

  if (!token || !me) {
    return (
      <JoinScreen
        onJoined={(newToken, joinedUser) => {
          setOfflineSnapshotMode(false);
          setToken(newToken);
          setMe(joinedUser);
        }}
        onOpenOfflineSnapshot={openOfflineSnapshot}
      />
    );
  }

  if (appLocked && settings.appLockPin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#075E54] via-[#0F766E] to-[#0B141A] flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-white dark:bg-[#111B21] rounded-3xl p-6 shadow-2xl text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#00A884]/15 text-[#00A884] flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <div>
            <h2 className="font-display font-bold text-xl text-slate-900 dark:text-slate-100">
              MTA WhatsApp Locked
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Enter your passcode to unlock chats
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (unlockDraft === settings.appLockPin) {
                setAppLocked(false);
                setUnlockDraft('');
                setUnlockError('');
              } else {
                setUnlockError('Incorrect passcode. Please try again.');
              }
            }}
            className="space-y-3"
          >
            <input
              type="password"
              autoFocus
              value={unlockDraft}
              onChange={(e) => setUnlockDraft(e.target.value)}
              placeholder="Passcode"
              className="w-full h-11 px-4 rounded-xl bg-slate-100 dark:bg-[#202C33] text-center text-base tracking-widest focus:outline-none focus:ring-2 focus:ring-[#00A884]"
            />
            {unlockError && (
              <p className="text-xs text-rose-600 font-medium">{unlockError}</p>
            )}
            <button
              type="submit"
              className={`w-full h-11 rounded-xl ${theme.accentBg} text-white font-semibold text-sm cursor-pointer`}
            >
              Unlock App
            </button>
          </form>
        </div>
      </div>
    );
  }

  const activeRoom = rooms.find((r) => r.id === activeRoomId) || rooms[0] || null;

  const navButtons = [
    { id: 'chats', label: 'Chats', icon: MessageCircle },
    { id: 'status', label: 'Status', icon: CircleDot },
    { id: 'calls', label: 'Calls', icon: Phone },
    { id: 'themes', label: 'Themes', icon: Palette },
    { id: 'settings', label: 'Settings', icon: Settings },
  ] as const;

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-slate-100 dark:bg-[#0B141A] text-slate-900 dark:text-slate-100">
      {offlineSnapshotMode && (
        <div className="bg-amber-500 text-slate-950 px-4 py-1.5 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span>
            Viewing Offline HTML Snapshot — connect to the internet and sign in to send live messages &amp; calls.
          </span>
          <button
            type="button"
            onClick={() => {
              setToken(null);
              setMe(null);
              setOfflineSnapshotMode(false);
            }}
            className="px-2.5 py-0.5 rounded-md bg-slate-950 text-white text-[11px] font-semibold cursor-pointer"
          >
            Go Online / Sign In
          </button>
        </div>
      )}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Desktop Navigation Rail */}
        <nav
          aria-label="MTA WhatsApp navigation"
          className="hidden md:flex flex-col items-center justify-between w-16 py-4 bg-white dark:bg-[#202C33] border-r border-slate-200 dark:border-[#2A3942] shrink-0"
        >
          <div className="flex flex-col items-center gap-3">
            <img
              src={resolveAsset(COMMUNITY_AVATAR)}
              alt="MTA WhatsApp Bhit Shah"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-xl object-cover mb-2"
            />
            {navButtons.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  title={item.label}
                  aria-label={item.label}
                  className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                    active
                      ? `${theme.accentBg} text-white shadow-sm`
                      : 'text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#2A3942]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </button>
              );
            })}
          </div>
          <div className="flex flex-col items-center gap-2">
            <PWAInstallButton
              compact
              className="w-11 h-11 rounded-xl bg-[#00A884]/15 text-[#00A884] hover:bg-[#00A884]/25 flex items-center justify-center transition-colors cursor-pointer"
            />
          </div>
        </nav>

        {/* Main Workspace */}
        {activeTab === 'chats' && (
          <div className="flex-1 min-w-0 flex overflow-hidden">
            <div
              className={`${
                mobileShowChat ? 'hidden md:block' : 'block'
              } w-full md:w-88 lg:w-96 shrink-0 h-full`}
            >
              <ChatSidebar
                me={me}
                users={users}
                contacts={contacts}
                rooms={rooms}
                activeRoomId={activeRoom?.id || null}
                theme={theme}
                darkMode={darkMode}
                settings={settings}
                onToggleDarkMode={() => setDarkMode((d) => !d)}
                onSelectRoom={(roomId) => {
                  setActiveRoomId(roomId);
                  setMobileShowChat(true);
                }}
                onStartDirectChat={handleStartDirectChat}
                onOpenAddContact={() => setAddContactDraft({ name: '', phone: '' })}
                onDeleteContact={handleDeleteContact}
                onOpenNewGroup={() => setNewGroupOpen(true)}
                onOpenEditProfile={() => setEditProfileOpen(true)}
                onOpenSettings={() => setActiveTab('settings')}
                onTogglePinRoom={(id) => toggleArraySetting('pinnedRoomIds', id)}
                onToggleArchiveRoom={(id) => toggleArraySetting('archivedRoomIds', id)}
              />
            </div>

            <div
              className={`${
                mobileShowChat ? 'block' : 'hidden md:block'
              } flex-1 min-w-0 h-full`}
            >
              {activeRoom ? (
                <ChatWindow
                  me={me}
                  room={activeRoom}
                  allRooms={rooms}
                  users={users}
                  contacts={contacts}
                  theme={theme}
                  settings={settings}
                  typingUsers={typingByRoom[activeRoom.id] || {}}
                  token={token}
                  onBackMobile={() => setMobileShowChat(false)}
                  onSendMessage={(payload: {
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
                  }) => {
                    const msgId = `msg_${Date.now()}_${Math.random()
                      .toString(36)
                      .slice(2, 7)}`;
                    sendWs('message:send', { ...payload, id: msgId });
                  }}
                  onEditMessage={(roomId, messageId, nextText) =>
                    sendWs('message:edit', { roomId, messageId, text: nextText })
                  }
                  onReact={(roomId, messageId, emoji) =>
                    sendWs('message:react', { roomId, messageId, emoji })
                  }
                  onStar={(roomId, messageId) =>
                    sendWs('message:star', { roomId, messageId })
                  }
                  onDelete={(roomId, messageId) =>
                    sendWs('message:delete', { roomId, messageId })
                  }
                  onVotePoll={(roomId, messageId, optionId) =>
                    sendWs('poll:vote', { roomId, messageId, optionId })
                  }
                  onTypingState={(roomId, state) =>
                    sendWs('typing:update', { roomId, state })
                  }
                  onStartCall={handleStartCall}
                  onTogglePinRoom={(id) => toggleArraySetting('pinnedRoomIds', id)}
                  onToggleMuteRoom={(id) => toggleArraySetting('mutedRoomIds', id)}
                  onToggleArchiveRoom={(id) => toggleArraySetting('archivedRoomIds', id)}
                  onToggleBlockUser={(id) => toggleArraySetting('blockedUserIds', id)}
                  onOpenDirectChat={handleStartDirectChat}
                  onOpenAddContact={(prefillName = '', prefillPhone = '') =>
                    setAddContactDraft({ name: prefillName, phone: prefillPhone })
                  }
                />
              ) : (
                <div className="h-full flex items-center justify-center p-8 text-center">
                  <p className="text-sm text-slate-500">
                    Select a chat or add a contact by phone number to start messaging.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'status' && (
          <div className="flex-1 min-w-0 h-full">
            <StatusPanel
              me={me}
              users={users}
              statuses={statuses}
              theme={theme}
              token={token}
              onStatusCreated={(st) =>
                setStatuses((prev) =>
                  prev.some((x) => x.id === st.id) ? prev : [st, ...prev]
                )
              }
              onMarkViewed={(id) =>
                setStatuses((prev) =>
                  prev.map((s) =>
                    s.id === id && !s.viewedBy.includes(me.id)
                      ? { ...s, viewedBy: [...s.viewedBy, me.id] }
                      : s
                  )
                )
              }
            />
          </div>
        )}

        {activeTab === 'calls' && (
          <div className="flex-1 min-w-0 h-full">
            <CallsPanel
              me={me}
              users={users}
              contacts={contacts}
              calls={calls}
              theme={theme}
              onStartCall={handleStartCall}
              onOpenAddContact={() => setAddContactDraft({ name: '', phone: '' })}
            />
          </div>
        )}

        {activeTab === 'themes' && (
          <div className="flex-1 min-w-0 h-full">
            <ThemesPanel
              activeThemeId={themeId}
              settings={settings}
              darkMode={darkMode}
              onSelectTheme={setThemeId}
              onUpdateSettings={updateSettings}
              onToggleDarkMode={() => setDarkMode((d) => !d)}
            />
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="flex-1 min-w-0 h-full">
            <SettingsPanel
              me={me}
              users={users}
              rooms={rooms}
              token={token}
              theme={theme}
              activeThemeId={themeId}
              darkMode={darkMode}
              settings={settings}
              onUpdateSettings={updateSettings}
              onSelectTheme={setThemeId}
              onToggleDarkMode={() => setDarkMode((d) => !d)}
              onOpenEditProfile={() => setEditProfileOpen(true)}
              onLockAppNow={() => setAppLocked(true)}
              onPlayTestSound={playSoftChime}
              onNavigateThemes={() => setActiveTab('themes')}
            />
          </div>
        )}
      </div>

      {/* Mobile Bottom Nav */}
      {!(activeTab === 'chats' && mobileShowChat) && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden h-14 bg-white dark:bg-[#202C33] border-t border-slate-200 dark:border-[#2A3942] grid grid-cols-5 shrink-0"
        >
          {navButtons.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id === 'chats') setMobileShowChat(false);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                  active ? theme.accentText : 'text-slate-500 dark:text-slate-300'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Modals & Live WebRTC Call Overlay */}
      {addContactDraft !== null && (
        <AddContactModal
          token={token}
          theme={theme}
          initialName={addContactDraft.name}
          initialPhone={addContactDraft.phone}
          onClose={() => setAddContactDraft(null)}
          onContactSaved={({ contacts: nextContacts, matchedUser, room }) => {
            setContacts(nextContacts);
            if (matchedUser) {
              setUsers((prev) => {
                const exists = prev.some((u) => u.id === matchedUser.id);
                return exists
                  ? prev.map((u) => (u.id === matchedUser.id ? matchedUser : u))
                  : [...prev, matchedUser];
              });
            }
            if (room) {
              setRooms((prev) =>
                prev.some((r) => r.id === room.id) ? prev : [room, ...prev]
              );
              setActiveRoomId(room.id);
              setActiveTab('chats');
              setMobileShowChat(true);
            }
          }}
        />
      )}

      {newGroupOpen && (
        <GroupModal
          me={me}
          users={users}
          theme={theme}
          onClose={() => setNewGroupOpen(false)}
          onCreate={handleCreateGroup}
        />
      )}

      {editProfileOpen && (
        <ProfileModal
          me={me}
          token={token}
          theme={theme}
          onClose={() => setEditProfileOpen(false)}
          onUpdated={(u) => setMe(u)}
        />
      )}

      {activeCall && (
        <CallOverlay
          call={activeCall}
          localStream={localStream}
          remoteStream={remoteStream}
          micMuted={micMuted}
          cameraOff={cameraOff}
          mediaError={callMediaError}
          onAccept={handleAcceptCall}
          onReject={handleRejectCall}
          onEnd={handleEndCall}
          onToggleMic={handleToggleMic}
          onToggleCamera={handleToggleCamera}
        />
      )}

      <OfflineIndicator hidden={offlineSnapshotMode} />
    </div>
  );
}
