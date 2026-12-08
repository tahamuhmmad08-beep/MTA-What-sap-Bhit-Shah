import { useRef, useState } from 'react';
import { Camera, Eye, Plus, Type, X } from 'lucide-react';
import { apiUrl, resolveAsset } from '../api';
import { ChatTheme, StatusItem, User } from '../types';
import { Avatar } from './Avatar';

interface StatusPanelProps {
  me: User;
  users: User[];
  statuses: StatusItem[];
  theme: ChatTheme;
  token: string;
  onStatusCreated: (status: StatusItem) => void;
  onMarkViewed: (statusId: string) => void;
}

const STATUS_GRADIENTS = [
  'linear-gradient(135deg, #075E54 0%, #10B981 100%)',
  'linear-gradient(135deg, #BE123C 0%, #EA580C 100%)',
  'linear-gradient(135deg, #1D4ED8 0%, #06B6D4 100%)',
  'linear-gradient(135deg, #6D28D9 0%, #DB2777 100%)',
];

export function StatusPanel({
  me,
  users,
  statuses,
  theme,
  token,
  onStatusCreated,
  onMarkViewed,
}: StatusPanelProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [mode, setMode] = useState<'media' | 'text'>('media');
  const [caption, setCaption] = useState('');
  const [bgGradient, setBgGradient] = useState(STATUS_GRADIENTS[0]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [viewing, setViewing] = useState<StatusItem | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setSelectedFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    setMode('media');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      let mediaType: 'image' | 'video' | 'text' = 'text';
      let mediaUrl: string | undefined;

      if (mode === 'media' && selectedFile) {
        mediaType = selectedFile.type.startsWith('video/') ? 'video' : 'image';
        const fd = new FormData();
        fd.append('file', selectedFile);
        const upRes = await fetch(apiUrl('/api/upload'), {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: fd,
        });
        const upData = (await upRes.json()) as { url?: string };
        if (!upRes.ok || !upData.url) return;
        mediaUrl = upData.url;
      }

      const res = await fetch(apiUrl('/api/statuses'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mediaType,
          mediaUrl,
          caption: caption.trim(),
          bgGradient: mode === 'text' ? bgGradient : undefined,
        }),
      });
      const data = (await res.json()) as { status?: StatusItem };
      if (res.ok && data.status) {
        onStatusCreated(data.status);
        setComposerOpen(false);
        setCaption('');
        setSelectedFile(null);
        setPreviewUrl('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openStatus = (st: StatusItem) => {
    setViewing(st);
    onMarkViewed(st.id);
    fetch(apiUrl(`/api/statuses/${st.id}/view`), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 dark:bg-[#0B141A] p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className={`${theme.headerBg} text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm`}>
          <div>
            <h2 className="font-display font-bold text-xl">MTA Status Updates</h2>
            <p className="text-xs sm:text-sm text-white/85">
              Share photos, short videos, or colorful text moments with everyone
            </p>
          </div>
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-white text-slate-900 text-sm font-semibold flex items-center gap-2 hover:bg-white/90 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Status</span>
          </button>
        </div>

        {statuses.length === 0 ? (
          <div className="bg-white dark:bg-[#111B21] border border-slate-200 dark:border-[#2A3942] rounded-2xl p-8 text-center space-y-3">
            <Camera className="w-10 h-10 text-[#00A884] mx-auto" />
            <p className="font-display font-bold text-base text-slate-900 dark:text-slate-100">
              No status updates yet
            </p>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Post a photo, short video, or colorful text status for your saved contacts to see.
            </p>
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className={`px-4 py-2 rounded-xl ${theme.accentBg} text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer`}
            >
              <Plus className="w-4 h-4" />
              <span>Share First Status</span>
            </button>
          </div>
        ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {statuses.map((st) => {
            const author = users.find((u) => u.id === st.userId);
            const viewed = st.viewedBy.includes(me.id);
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => openStatus(st)}
                className="relative h-72 rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 dark:border-[#2A3942] text-left group cursor-pointer shadow-xs"
              >
                {st.mediaType === 'image' && st.mediaUrl ? (
                  <img
                    src={resolveAsset(st.mediaUrl)}
                    alt={st.caption || author?.name || 'Status'}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                ) : st.mediaType === 'video' && st.mediaUrl ? (
                  <video
                    src={resolveAsset(st.mediaUrl)}
                    muted
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <div
                    style={{ background: st.bgGradient || STATUS_GRADIENTS[0] }}
                    className="absolute inset-0 flex items-center justify-center p-5 text-center"
                  >
                    <p className="font-display font-bold text-lg text-white leading-snug">
                      {st.caption}
                    </p>
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/35" />

                <div className="relative z-10 h-full p-3.5 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <div
                      className={`p-0.5 rounded-full ${
                        viewed ? 'bg-white/40' : 'bg-emerald-400'
                      }`}
                    >
                      <Avatar
                        name={author?.name || 'User'}
                        src={author?.avatar}
                        size="sm"
                      />
                    </div>
                    <span className="text-[11px] text-white/85 flex items-center gap-1 tabular-nums">
                      <Eye className="w-3.5 h-3.5" />
                      {st.viewedBy.length}
                    </span>
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-white">
                      {author?.id === me.id ? 'Your Status' : author?.name || 'Member'}
                    </p>
                    {st.mediaType !== 'text' && st.caption && (
                      <p className="text-xs text-white/85 line-clamp-2 mt-0.5">
                        {st.caption}
                      </p>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        )}
      </div>

      {/* Status Composer Modal */}
      {composerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#202C33] rounded-2xl shadow-2xl overflow-hidden">
            <div className={`${theme.headerBg} text-white px-5 py-3.5 flex items-center justify-between`}>
              <h3 className="font-display font-bold text-base">New Status</h3>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-[#2A3942]">
                <button
                  type="button"
                  onClick={() => setMode('media')}
                  className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    mode === 'media'
                      ? 'bg-white dark:bg-[#111B21] text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Camera className="w-4 h-4" />
                  <span>Photo / Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('text')}
                  className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    mode === 'text'
                      ? 'bg-white dark:bg-[#111B21] text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Type className="w-4 h-4" />
                  <span>Text Card</span>
                </button>
              </div>

              {mode === 'media' ? (
                <div className="space-y-3">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*,video/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  {previewUrl ? (
                    <div className="relative h-56 rounded-xl overflow-hidden bg-black">
                      {selectedFile?.type.startsWith('video/') ? (
                        <video src={previewUrl} controls className="w-full h-full object-contain" />
                      ) : (
                        <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                      )}
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="absolute bottom-3 right-3 px-3 py-1.5 rounded-lg bg-black/75 text-white text-xs font-semibold cursor-pointer"
                      >
                        Change
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="w-full h-48 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-600 flex flex-col items-center justify-center gap-2 text-slate-600 dark:text-slate-300 hover:border-[#00A884] cursor-pointer"
                    >
                      <Camera className="w-8 h-8 text-[#00A884]" />
                      <span className="text-sm font-semibold">Pick a photo or video</span>
                    </button>
                  )}

                  <input
                    type="text"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Add a caption..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-[#2A3942] text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  <div
                    style={{ background: bgGradient }}
                    className="h-52 rounded-xl p-5 flex items-center justify-center"
                  >
                    <textarea
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder="Write your status..."
                      rows={4}
                      className="w-full bg-transparent text-white placeholder:text-white/75 text-center font-display font-bold text-xl resize-none focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    {STATUS_GRADIENTS.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setBgGradient(g)}
                        style={{ background: g }}
                        className={`w-8 h-8 rounded-full cursor-pointer ${
                          bgGradient === g ? 'ring-2 ring-[#00A884] ring-offset-2' : ''
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={
                  submitting ||
                  (mode === 'media' && !selectedFile) ||
                  (mode === 'text' && !caption.trim())
                }
                className={`w-full py-2.5 rounded-xl ${theme.accentBg} disabled:opacity-50 text-white text-sm font-semibold cursor-pointer`}
              >
                {submitting ? 'Publishing...' : 'Share Status'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Fullscreen Status Viewer */}
      {viewing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setViewing(null)}
            aria-label="Close status"
            className="absolute top-4 right-4 z-30 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="relative w-full max-w-md h-[82vh] rounded-3xl overflow-hidden bg-slate-900 flex flex-col justify-between">
            {viewing.mediaType === 'image' && viewing.mediaUrl ? (
              <img
                src={resolveAsset(viewing.mediaUrl)}
                alt={viewing.caption || 'Status'}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : viewing.mediaType === 'video' && viewing.mediaUrl ? (
              <video
                src={resolveAsset(viewing.mediaUrl)}
                autoPlay
                controls
                className="absolute inset-0 w-full h-full object-contain bg-black"
              />
            ) : (
              <div
                style={{ background: viewing.bgGradient || STATUS_GRADIENTS[0] }}
                className="absolute inset-0 flex items-center justify-center p-8 text-center"
              >
                <p className="font-display font-bold text-2xl text-white">
                  {viewing.caption}
                </p>
              </div>
            )}

            <div className="relative z-10 p-4 bg-gradient-to-b from-black/70 to-transparent flex items-center gap-3">
              <Avatar
                name={users.find((u) => u.id === viewing.userId)?.name || 'User'}
                src={users.find((u) => u.id === viewing.userId)?.avatar}
                size="sm"
              />
              <div className="text-white">
                <p className="text-sm font-semibold">
                  {users.find((u) => u.id === viewing.userId)?.name || 'Member'}
                </p>
                <p className="text-xs text-white/75">
                  {new Date(viewing.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>

            {viewing.mediaType !== 'text' && viewing.caption && (
              <div className="relative z-10 p-5 bg-gradient-to-t from-black/85 to-transparent text-center">
                <p className="text-sm text-white font-medium">{viewing.caption}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
