import { useState } from 'react';
import {
  Bell,
  Check,
  Copy,
  Database,
  Download,
  Eye,
  FileCode2,
  Info,
  Lock,
  MessageSquare,
  Moon,
  Palette,
  Shield,
  Sliders,
  Smartphone,
  Sun,
  User as UserIcon,
  Volume2,
} from 'lucide-react';
import { apiUrl, getInviteShareUrl, resolveAsset } from '../api';
import {
  BHIT_SHAH_SHRINE_PHOTO,
  BOTANICAL_WALLPAPER,
  CHAT_THEMES,
} from '../themes';
import { ChatRoom, ChatTheme, ChatThemeId, User, UserSettings } from '../types';
import { Avatar } from './Avatar';
import { PWAInstallButton } from './PWAInstallControls';

interface SettingsPanelProps {
  me: User;
  users: User[];
  rooms: ChatRoom[];
  token: string;
  theme: ChatTheme;
  activeThemeId: ChatThemeId;
  darkMode: boolean;
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onSelectTheme: (id: ChatThemeId) => void;
  onToggleDarkMode: () => void;
  onOpenEditProfile: () => void;
  onLockAppNow: () => void;
  onPlayTestSound: () => void;
  onNavigateThemes: () => void;
}

type SettingsSection =
  | 'account'
  | 'privacy'
  | 'chats'
  | 'notifications'
  | 'storage'
  | 'about';

export function SettingsPanel({
  me,
  users,
  rooms,
  token,
  theme,
  activeThemeId,
  darkMode,
  settings,
  onUpdateSettings,
  onSelectTheme,
  onToggleDarkMode,
  onOpenEditProfile,
  onLockAppNow,
  onPlayTestSound,
  onNavigateThemes,
}: SettingsPanelProps) {
  const [section, setSection] = useState<SettingsSection>('chats');
  const [newAccountPin, setNewAccountPin] = useState('');
  const [pinSavedMsg, setPinSavedMsg] = useState('');
  const [lockPinDraft, setLockPinDraft] = useState(settings.appLockPin);
  const [downloadingHtml, setDownloadingHtml] = useState(false);
  const [htmlDownloadMsg, setHtmlDownloadMsg] = useState('');
  const [copiedLiveUrl, setCopiedLiveUrl] = useState(false);

  const liveAppUrl = (() => {
    try {
      const url = getInviteShareUrl();
      if (url.startsWith('http')) {
        return new URL(url).origin;
      }
      return url;
    } catch {
      return window.location.origin;
    }
  })();

  const isPrivatePreviewUrl =
    liveAppUrl.includes('ais-dev-') || liveAppUrl.includes('ais-pre-');

  const handleCopyLiveUrl = async () => {
    try {
      await navigator.clipboard.writeText(liveAppUrl);
      setCopiedLiveUrl(true);
      setTimeout(() => setCopiedLiveUrl(false), 2500);
    } catch {
      // Ignore clipboard errors
    }
  };

  // Compute real media & message statistics
  let totalMessages = 0;
  let totalPhotos = 0;
  let totalVideos = 0;
  let totalAudio = 0;
  let totalDocs = 0;
  rooms.forEach((r) => {
    r.messages.forEach((m) => {
      totalMessages++;
      if (m.type === 'image') totalPhotos++;
      else if (m.type === 'video') totalVideos++;
      else if (m.type === 'audio') totalAudio++;
      else if (m.type === 'file') totalDocs++;
    });
  });

  const handleSaveAccountPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(apiUrl('/api/me'), {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ newPin: newAccountPin.trim() }),
    });
    if (res.ok) {
      setPinSavedMsg(
        newAccountPin.trim() ? 'Account PIN updated!' : 'Account PIN cleared.'
      );
      setNewAccountPin('');
      setTimeout(() => setPinSavedMsg(''), 2500);
    }
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'MTA WhatsApp Bhit Shah',
      developer: 'Muhammad Taha Ansari',
      profile: me,
      rooms,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mta-whatsapp-bhit-shah-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCompleteHtml = async () => {
    setDownloadingHtml(true);
    setHtmlDownloadMsg('');
    try {
      let htmlContent = '';
      if (token && token !== '__offline_snapshot__') {
        const res = await fetch(apiUrl('/api/export-app-html'), {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          htmlContent = await res.text();
        }
      }
      if (!htmlContent) {
        htmlContent = `<!doctype html>\n${document.documentElement.outerHTML}`;
      }
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'MTA-WhatsApp-Bhit-Shah.html';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setHtmlDownloadMsg('Complete HTML file downloaded (MTA-WhatsApp-Bhit-Shah.html).');
      setTimeout(() => setHtmlDownloadMsg(''), 4000);
    } catch {
      setHtmlDownloadMsg('Could not generate HTML file. Check your connection.');
    } finally {
      setDownloadingHtml(false);
    }
  };

  const navItems: {
    id: SettingsSection;
    label: string;
    desc: string;
    icon: typeof Shield;
  }[] = [
    {
      id: 'chats',
      label: 'Chats & Wallpaper',
      desc: 'Shrine opacity, font size & bubbles',
      icon: MessageSquare,
    },
    {
      id: 'privacy',
      label: 'Privacy & Safety',
      desc: 'Read receipts, online status & blocklist',
      icon: Shield,
    },
    {
      id: 'account',
      label: 'Account & App Lock',
      desc: 'Profile, login PIN & passcode lock',
      icon: Lock,
    },
    {
      id: 'notifications',
      label: 'Sounds & Alerts',
      desc: 'Message chimes & muted chats',
      icon: Bell,
    },
    {
      id: 'storage',
      label: 'Storage & Backup',
      desc: 'Media statistics & JSON export',
      icon: Database,
    },
    {
      id: 'about',
      label: 'About App',
      desc: 'Developer details & app info',
      icon: Info,
    },
  ];

  const blockedUsers = users.filter((u) => settings.blockedUserIds.includes(u.id));
  const mutedRooms = rooms.filter((r) => settings.mutedRoomIds.includes(r.id));

  return (
    <div className="h-full overflow-y-auto bg-slate-50 dark:bg-[#0B141A] p-4 sm:p-6">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Header Card */}
        <div
          className={`${theme.headerBg} text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm`}
        >
          <div className="flex items-center gap-3.5">
            <Avatar name={me.name} src={me.avatar} size="lg" isOnline />
            <div>
              <h2 className="font-display font-bold text-xl">Settings</h2>
              <p className="text-xs sm:text-sm text-white/85">
                {me.name} · {me.phone}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton className="px-3.5 py-2 rounded-xl bg-emerald-300 text-slate-950 text-xs sm:text-sm font-semibold hover:bg-emerald-200 cursor-pointer flex items-center gap-1.5" />
            <button
              type="button"
              onClick={onOpenEditProfile}
              className="px-3.5 py-2 rounded-xl bg-white text-slate-900 text-xs sm:text-sm font-semibold hover:bg-white/90 cursor-pointer flex items-center gap-1.5"
            >
              <UserIcon className="w-4 h-4" />
              <span>Edit Profile</span>
            </button>
            <button
              type="button"
              onClick={onNavigateThemes}
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-semibold cursor-pointer flex items-center gap-1.5"
            >
              <Palette className="w-4 h-4" />
              <span>Themes</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Category Selector */}
          <div className="lg:col-span-4 bg-white dark:bg-[#111B21] border border-slate-200 dark:border-[#2A3942] rounded-2xl p-2 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`w-full p-3 rounded-xl flex items-start gap-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-100 dark:bg-[#202C33]'
                      : 'hover:bg-slate-50 dark:hover:bg-[#202C33]/60'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      active
                        ? `${theme.accentBg} text-white`
                        : 'bg-slate-100 dark:bg-[#2A3942] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {item.label}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Settings Content */}
          <div className="lg:col-span-8 bg-white dark:bg-[#111B21] border border-slate-200 dark:border-[#2A3942] rounded-2xl p-5 space-y-5">
            {section === 'chats' && (
              <>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                      Home & Chat Wallpaper
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Choose your background photo and adjust opacity
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleDarkMode}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#202C33] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
                  </button>
                </div>

                {/* Wallpaper Picker */}
                <div className="grid grid-cols-3 gap-3">
                  {(
                    [
                      {
                        id: 'bhit-shrine',
                        label: 'Bhit Shah Shrine',
                        img: BHIT_SHAH_SHRINE_PHOTO,
                      },
                      {
                        id: 'botanical',
                        label: 'Botanical Pattern',
                        img: BOTANICAL_WALLPAPER,
                      },
                      {
                        id: 'solid',
                        label: 'Clean Solid',
                        img: '',
                      },
                    ] as const
                  ).map((wp) => {
                    const selected = settings.wallpaperMode === wp.id;
                    return (
                      <button
                        key={wp.id}
                        type="button"
                        onClick={() => onUpdateSettings({ wallpaperMode: wp.id })}
                        className={`rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                          selected
                            ? 'border-[#00A884] ring-2 ring-[#00A884]/25'
                            : 'border-slate-200 dark:border-[#2A3942]'
                        }`}
                      >
                        <div className="h-20 bg-[#EFEAE2] dark:bg-[#0B141A] relative overflow-hidden">
                          {wp.img && (
                            <img
                              src={resolveAsset(wp.img)}
                              alt={wp.label}
                              style={{ opacity: settings.wallpaperOpacity / 100 + 0.15 }}
                              className="w-full h-full object-cover"
                            />
                          )}
                          {selected && (
                            <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#00A884] text-white flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                        <p className="px-2.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {wp.label}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Wallpaper Opacity Slider */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#202C33] space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Background Photo Opacity</span>
                    </span>
                    <span className="tabular-nums text-[#00A884]">
                      {settings.wallpaperOpacity}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={35}
                    step={1}
                    value={settings.wallpaperOpacity}
                    onChange={(e) =>
                      onUpdateSettings({ wallpaperOpacity: Number(e.target.value) })
                    }
                    className="w-full accent-[#00A884] cursor-pointer"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Low opacity keeps the Bhit Shah Shrine photo soft and messages easy to read.
                  </p>
                </div>

                {/* Quick Color Palette Bar */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Color Accent
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {Object.values(CHAT_THEMES).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onSelectTheme(t.id)}
                        className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                          activeThemeId === t.id
                            ? 'border-[#00A884] bg-slate-100 dark:bg-[#202C33]'
                            : 'border-slate-200 dark:border-[#2A3942]'
                        }`}
                      >
                        <span
                          style={{
                            background: `linear-gradient(135deg, ${t.swatch[0]}, ${t.swatch[1]})`,
                          }}
                          className="w-4 h-4 rounded-full"
                        />
                        <span>{t.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font Size & Bubble Style */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                      Message Text Size
                    </p>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#202C33]">
                      {(['small', 'medium', 'large'] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => onUpdateSettings({ fontSize: sz })}
                          className={`py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                            settings.fontSize === sz
                              ? `${theme.accentBg} text-white`
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                      Bubble Corner Style
                    </p>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#202C33]">
                      {(['rounded', 'classic', 'sharp'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => onUpdateSettings({ bubbleStyle: st })}
                          className={`py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                            settings.bubbleStyle === st
                              ? `${theme.accentBg} text-white`
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Enter Key Sends */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#202C33]">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Enter Key Sends Message
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Press Enter to send immediately (Shift+Enter for new line)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ enterToSend: !settings.enterToSend })
                    }
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      settings.enterToSend
                        ? `${theme.accentBg} text-white`
                        : 'bg-slate-100 dark:bg-[#202C33] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {settings.enterToSend ? 'On' : 'Off'}
                  </button>
                </div>
              </>
            )}

            {section === 'privacy' && (
              <div className="space-y-4">
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                  Privacy & Safety Controls
                </h3>

                {[
                  {
                    key: 'readReceipts' as const,
                    title: 'Read Receipts (Blue Ticks)',
                    desc: 'Let others see when you have read their messages',
                    icon: Eye,
                  },
                  {
                    key: 'showOnlineStatus' as const,
                    title: 'Share Online & Last Seen',
                    desc: 'Display your active status in chats and contacts',
                    icon: UserIcon,
                  },
                  {
                    key: 'showTypingStatus' as const,
                    title: 'Share Typing & Recording Indicators',
                    desc: 'Show when you are typing or recording a voice note',
                    icon: MessageSquare,
                  },
                ].map((row) => {
                  const Icon = row.icon;
                  const enabled = settings[row.key];
                  return (
                    <div
                      key={row.key}
                      className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-[#202C33]"
                    >
                      <div className="flex items-start gap-3">
                        <Icon className="w-4 h-4 text-[#00A884] mt-0.5 shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {row.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {row.desc}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ [row.key]: !enabled })}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                          enabled
                            ? `${theme.accentBg} text-white`
                            : 'bg-slate-200 dark:bg-[#2A3942] text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {enabled ? 'Enabled' : 'Hidden'}
                      </button>
                    </div>
                  );
                })}

                <div className="pt-2 border-t border-slate-100 dark:border-[#202C33]">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                    Blocked Contacts ({blockedUsers.length})
                  </p>
                  {blockedUsers.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No blocked contacts. You can block someone from a chat’s options menu.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {blockedUsers.map((u) => (
                        <div
                          key={u.id}
                          className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-[#2A3942]"
                        >
                          <div className="flex items-center gap-2.5">
                            <Avatar name={u.name} src={u.avatar} size="xs" />
                            <span className="text-sm font-medium">{u.name}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                blockedUserIds: settings.blockedUserIds.filter(
                                  (id) => id !== u.id
                                ),
                              })
                            }
                            className="text-xs font-semibold text-[#00A884] hover:underline cursor-pointer"
                          >
                            Unblock
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {section === 'account' && (
              <div className="space-y-5">
                <div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                    Account & App Lock
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Protect your profile and lock the app screen with a passcode
                  </p>
                </div>

                {/* App Lock Passcode */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#202C33] space-y-3">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Screen App Lock Passcode
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="password"
                      maxLength={8}
                      value={lockPinDraft}
                      onChange={(e) => setLockPinDraft(e.target.value)}
                      placeholder="Enter 4-digit passcode"
                      className="flex-1 min-w-[160px] h-10 px-3.5 rounded-xl bg-white dark:bg-[#111B21] border border-slate-200 dark:border-[#2A3942] text-sm focus:outline-none focus:ring-2 focus:ring-[#00A884]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({ appLockPin: lockPinDraft.trim() })
                      }
                      className={`h-10 px-4 rounded-xl ${theme.accentBg} text-white text-xs font-semibold cursor-pointer`}
                    >
                      {lockPinDraft.trim() ? 'Save App Lock' : 'Disable Lock'}
                    </button>
                    {settings.appLockPin && (
                      <button
                        type="button"
                        onClick={onLockAppNow}
                        className="h-10 px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                      >
                        Lock App Now
                      </button>
                    )}
                  </div>
                </div>

                {/* Server Login PIN */}
                <form
                  onSubmit={handleSaveAccountPin}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#2A3942] space-y-3"
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Two-Step Login PIN
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Set or update the PIN required when signing back into your phone handle.
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="password"
                      maxLength={8}
                      value={newAccountPin}
                      onChange={(e) => setNewAccountPin(e.target.value)}
                      placeholder="New PIN (leave empty to remove)"
                      className="flex-1 h-10 px-3.5 rounded-xl bg-slate-100 dark:bg-[#202C33] text-sm focus:outline-none focus:ring-2 focus:ring-[#00A884]"
                    />
                    <button
                      type="submit"
                      className={`h-10 px-4 rounded-xl ${theme.accentBg} text-white text-xs font-semibold cursor-pointer`}
                    >
                      Update PIN
                    </button>
                  </div>
                  {pinSavedMsg && (
                    <p className="text-xs font-semibold text-[#00A884]">{pinSavedMsg}</p>
                  )}
                </form>
              </div>
            )}

            {section === 'notifications' && (
              <div className="space-y-4">
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                  Sounds & Notifications
                </h3>

                <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 dark:bg-[#202C33]">
                  <div className="flex items-start gap-3">
                    <Volume2 className="w-5 h-5 text-[#00A884] mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Incoming Message Sound Chime
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Play a soft chime when new messages arrive in unmuted chats
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={onPlayTestSound}
                      className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#111B21] border border-slate-200 dark:border-[#2A3942] text-xs font-semibold cursor-pointer"
                    >
                      Test
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({ soundEffects: !settings.soundEffects })
                      }
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        settings.soundEffects
                          ? `${theme.accentBg} text-white`
                          : 'bg-slate-200 dark:bg-[#2A3942] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {settings.soundEffects ? 'On' : 'Muted'}
                    </button>
                  </div>
                </div>

                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                    Muted Chats ({mutedRooms.length})
                  </p>
                  {mutedRooms.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No chats are muted right now.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {mutedRooms.map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-[#2A3942]"
                        >
                          <span className="text-sm font-medium">{r.name}</span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                mutedRoomIds: settings.mutedRoomIds.filter(
                                  (id) => id !== r.id
                                ),
                              })
                            }
                            className="text-xs font-semibold text-[#00A884] hover:underline cursor-pointer"
                          >
                            Unmute
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {section === 'storage' && (
              <div className="space-y-4">
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                  Storage, Complete App HTML &amp; Backup
                </h3>

                {/* Complete Self-Contained HTML App Download Card */}
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/60 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span
                        className={`w-10 h-10 rounded-xl ${theme.accentBg} text-white flex items-center justify-center shrink-0`}
                      >
                        <FileCode2 className="w-5 h-5" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          Download Complete App HTML (.html)
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 max-w-md">
                          Downloads a complete standalone HTML file containing the full MTA WhatsApp Bhit Shah interface, themes, settings, Bhit Shah Shrine photo, and your saved chats &amp; contacts.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={downloadingHtml}
                      onClick={handleDownloadCompleteHtml}
                      className={`px-4 py-2.5 rounded-xl ${theme.accentBg} disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shrink-0 shadow-xs`}
                    >
                      <Download className="w-4 h-4" />
                      <span>
                        {downloadingHtml ? 'Preparing HTML...' : 'Download App HTML'}
                      </span>
                    </button>
                  </div>
                  {htmlDownloadMsg && (
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      {htmlDownloadMsg}
                    </p>
                  )}
                </div>

                {/* Android App Install & APK Live URL Card */}
                <div className="p-4 rounded-xl bg-sky-50 dark:bg-sky-950/25 border border-sky-200 dark:border-sky-800/60 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                        <Smartphone className="w-5 h-5" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          Android App Install &amp; APK Live URL
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 max-w-md">
                          {isPrivatePreviewUrl
                            ? 'This preview link requires Google sign-in, so external APK builders (Manus AI / PWABuilder) cannot open it directly. Click Deploy at the top-right of Google AI Studio to get a public https://...run.app Live App URL, then paste that deployed URL into Manus AI or PWABuilder to build your APK.'
                            : 'This public HTTPS URL includes a full PWA Manifest and Service Worker and is ready for Manus AI, PWABuilder, or direct Android home-screen install.'}
                        </p>
                      </div>
                    </div>
                    <PWAInstallButton showGuideFallback />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-white dark:bg-[#111B21] border border-slate-200 dark:border-[#2A3942] text-xs font-mono text-slate-700 dark:text-slate-200 truncate">
                      {liveAppUrl}
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyLiveUrl}
                      className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedLiveUrl ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
                          <span>Copied URL</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy URL</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 tabular-nums">
                  {[
                    { label: 'Total Chats', value: rooms.length },
                    { label: 'Messages', value: totalMessages },
                    { label: 'Photos', value: totalPhotos },
                    { label: 'Videos', value: totalVideos },
                    { label: 'Voice Notes', value: totalAudio },
                    { label: 'Documents', value: totalDocs },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#202C33] border border-slate-200/70 dark:border-[#2A3942]"
                    >
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {stat.label}
                      </p>
                      <p className="font-display font-bold text-xl text-slate-900 dark:text-slate-100 mt-1">
                        {stat.value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-[#2A3942] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Download JSON Data Backup
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Export your profile and message history as a JSON archive
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Export JSON</span>
                  </button>
                </div>
              </div>
            )}
            {section === 'about' && (
              <div className="space-y-4">
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
                  About MTA WhatsApp Bhit Shah
                </h3>

                <div className={`${theme.headerBg} text-white rounded-2xl p-5 space-y-2 shadow-xs`}>
                  <p className="text-xs uppercase tracking-wider text-white/80 font-semibold">
                    App Credits &amp; Developer Details
                  </p>
                  <p className="font-display font-extrabold text-xl">
                    Created by Muhammad Taha Ansari
                  </p>
                  <p className="text-xs sm:text-sm text-white/90 leading-relaxed">
                    This application was created and developed by{' '}
                    <strong>Muhammad Taha Ansari</strong>.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#202C33] border border-slate-200/70 dark:border-[#2A3942] space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-500 dark:text-slate-400">Application</span>
                    <span className="font-semibold">MTA WhatsApp Bhit Shah</span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-500 dark:text-slate-400">Developer</span>
                    <span className="font-semibold text-[#00A884]">
                      Muhammad Taha Ansari
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-500 dark:text-slate-400">Messaging</span>
                    <span className="font-semibold">
                      Real-Time Chat, Voice Notes, HD Media &amp; WebRTC Calls
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-500 dark:text-slate-400">Connectivity</span>
                    <span className="font-semibold">
                      Requires Internet for live chat &amp; calls
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/25 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Complete App HTML Package
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Save the entire app as a standalone .html file on your device.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={downloadingHtml}
                    onClick={handleDownloadCompleteHtml}
                    className={`px-4 py-2 rounded-xl ${theme.accentBg} disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer`}
                  >
                    <FileCode2 className="w-4 h-4" />
                    <span>
                      {downloadingHtml ? 'Preparing HTML...' : 'Download Complete HTML'}
                    </span>
                  </button>
                </div>
                {htmlDownloadMsg && (
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {htmlDownloadMsg}
                  </p>
                )}

                <div className="p-4 rounded-xl border border-sky-200 dark:border-sky-800/60 bg-sky-50 dark:bg-sky-950/25 flex flex-wrap items-center justify-between gap-3">
                  <div className="max-w-md">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Mobile App &amp; APK Live Link
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Install directly as a mobile web app or deploy from AI Studio for a public APK builder URL.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <PWAInstallButton showGuideFallback />
                    <button
                      type="button"
                      onClick={handleCopyLiveUrl}
                      className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedLiveUrl ? 'Copied' : 'Copy Live URL'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Quick Complete HTML App Export + Developer Credit Footer in Settings */}
        <div className="bg-white dark:bg-[#111B21] border border-slate-200 dark:border-[#2A3942] rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`w-9 h-9 rounded-xl ${theme.accentBg} text-white flex items-center justify-center shrink-0`}
            >
              <Info className="w-4 h-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                MTA WhatsApp Bhit Shah — Made by Muhammad Taha Ansari
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                This app was created by Muhammad Taha Ansari. Download the complete self-contained HTML app or view credits.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={downloadingHtml}
              onClick={handleDownloadCompleteHtml}
              className={`px-3.5 py-2 rounded-lg ${theme.accentBg} disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer`}
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span>{downloadingHtml ? 'Preparing...' : 'Download HTML'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('about')}
              className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#202C33] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2A3942] cursor-pointer"
            >
              App Details
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
