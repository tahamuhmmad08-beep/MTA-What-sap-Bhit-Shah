export type AppTab = 'chats' | 'status' | 'calls' | 'themes' | 'settings';

export type ChatThemeId =
  | 'bhit-emerald'
  | 'ajrak-royal'
  | 'sindh-sunset'
  | 'ocean-teal'
  | 'midnight-plum';

export interface ChatTheme {
  id: ChatThemeId;
  name: string;
  headerBg: string;
  accentBg: string;
  accentText: string;
  outgoingBubble: string;
  outgoingText: string;
  swatch: [string, string];
  useBotanicalWallpaper?: boolean;
}

export interface User {
  id: string;
  name: string;
  phone: string;
  about: string;
  avatar: string;
  online: boolean;
  lastSeen: string;
}

export interface SavedContact {
  id: string;
  name: string;
  phone: string;
  addedAt: string;
  matchedUserId?: string;
  matchedUser?: User | null;
}

export interface PollOption {
  id: string;
  text: string;
  votes: string[];
}

export interface LocationPayload {
  lat: number;
  lng: number;
  label: string;
}

export interface SharedContactPayload {
  id: string;
  name: string;
  phone: string;
  avatar: string;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  type:
    | 'text'
    | 'image'
    | 'video'
    | 'audio'
    | 'file'
    | 'poll'
    | 'sticker'
    | 'location'
    | 'contact';
  text: string;
  mediaUrl?: string;
  fileName?: string;
  fileSize?: number;
  durationSec?: number;
  waveform?: number[];
  pollQuestion?: string;
  pollOptions?: PollOption[];
  location?: LocationPayload;
  sharedContact?: SharedContactPayload;
  replyToId?: string;
  reactions: Record<string, string[]>;
  starredBy: string[];
  readBy: string[];
  edited?: boolean;
  deleted?: boolean;
  expiresAt?: number;
  createdAt: string;
}

export interface ChatRoom {
  id: string;
  type: 'direct' | 'group' | 'channel';
  name: string;
  description?: string;
  avatar: string;
  memberIds: string[];
  createdBy: string;
  createdAt: string;
  messages: ChatMessage[];
}

export interface StatusItem {
  id: string;
  userId: string;
  mediaType: 'image' | 'video' | 'text';
  mediaUrl?: string;
  caption?: string;
  bgGradient?: string;
  createdAt: string;
  viewedBy: string[];
}

export interface CallRecord {
  id: string;
  callerId: string;
  calleeId: string;
  mode: 'voice' | 'video';
  status: 'completed' | 'missed' | 'declined' | 'ringing';
  durationSec: number;
  createdAt: string;
}

export interface ActiveCallState {
  callId: string;
  peerUser: User;
  mode: 'voice' | 'video';
  direction: 'outgoing' | 'incoming';
  status: 'ringing' | 'connecting' | 'connected';
  startedAt?: number;
}

export interface UserSettings {
  wallpaperMode: 'bhit-shrine' | 'botanical' | 'solid';
  wallpaperOpacity: number;
  fontSize: 'small' | 'medium' | 'large';
  bubbleStyle: 'rounded' | 'classic' | 'sharp';
  enterToSend: boolean;
  readReceipts: boolean;
  showOnlineStatus: boolean;
  showTypingStatus: boolean;
  soundEffects: boolean;
  appLockPin: string;
  pinnedRoomIds: string[];
  mutedRoomIds: string[];
  archivedRoomIds: string[];
  blockedUserIds: string[];
}
