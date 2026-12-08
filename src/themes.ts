import { ChatTheme, ChatThemeId, UserSettings } from './types';

export const BHIT_SHAH_SHRINE_PHOTO =
  '/assets/aistudio/FB_IMG_1682849634466_42fc9d06.jpg';

export const BOTANICAL_WALLPAPER =
  '/src/assets/images/whatsapp_chat_wallpaper_1796620951221.jpg';

export const WHATSAPP_WALLPAPER = BHIT_SHAH_SHRINE_PHOTO;

export const COMMUNITY_AVATAR =
  '/src/assets/images/avatar_mta_community_1796620951878.jpg';

export const BHIT_SHAH_HERO = BHIT_SHAH_SHRINE_PHOTO;

export const DEFAULT_USER_SETTINGS: UserSettings = {
  wallpaperMode: 'bhit-shrine',
  wallpaperOpacity: 10,
  fontSize: 'medium',
  bubbleStyle: 'rounded',
  enterToSend: true,
  readReceipts: true,
  showOnlineStatus: true,
  showTypingStatus: true,
  soundEffects: true,
  appLockPin: '',
  pinnedRoomIds: [],
  mutedRoomIds: [],
  archivedRoomIds: [],
  blockedUserIds: [],
};

export const CHAT_THEMES: Record<ChatThemeId, ChatTheme> = {
  'bhit-emerald': {
    id: 'bhit-emerald',
    name: 'Bhit Shah Emerald',
    headerBg: 'bg-gradient-to-r from-[#075E54] via-[#0F766E] to-[#10B981]',
    accentBg: 'bg-[#00A884] hover:bg-[#008F70]',
    accentText: 'text-[#00A884]',
    outgoingBubble: 'bg-[#D9FDD3] dark:bg-[#005C4B]',
    outgoingText: 'text-slate-900 dark:text-slate-100',
    swatch: ['#075E54', '#10B981'],
    useBotanicalWallpaper: true,
  },
  'ajrak-royal': {
    id: 'ajrak-royal',
    name: 'Sindh Ajrak Royal',
    headerBg: 'bg-gradient-to-r from-[#881337] via-[#BE123C] to-[#0F766E]',
    accentBg: 'bg-[#BE123C] hover:bg-[#9F1239]',
    accentText: 'text-[#BE123C] dark:text-rose-400',
    outgoingBubble: 'bg-gradient-to-br from-[#FFE4E6] to-[#FECDD3] dark:from-[#881337] dark:to-[#9F1239]',
    outgoingText: 'text-slate-900 dark:text-white',
    swatch: ['#BE123C', '#0F766E'],
    useBotanicalWallpaper: true,
  },
  'sindh-sunset': {
    id: 'sindh-sunset',
    name: 'Indus Sunset Gold',
    headerBg: 'bg-gradient-to-r from-[#B45309] via-[#EA580C] to-[#DB2777]',
    accentBg: 'bg-[#EA580C] hover:bg-[#C2410C]',
    accentText: 'text-[#EA580C] dark:text-orange-400',
    outgoingBubble: 'bg-gradient-to-br from-[#FFEDD5] to-[#FED7AA] dark:from-[#9A3412] dark:to-[#C2410C]',
    outgoingText: 'text-slate-900 dark:text-white',
    swatch: ['#EA580C', '#DB2777'],
    useBotanicalWallpaper: true,
  },
  'ocean-teal': {
    id: 'ocean-teal',
    name: 'Sapphire Sky',
    headerBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#0284C7] to-[#06B6D4]',
    accentBg: 'bg-[#0284C7] hover:bg-[#0369A1]',
    accentText: 'text-[#0284C7] dark:text-sky-400',
    outgoingBubble: 'bg-gradient-to-br from-[#E0F2FE] to-[#BAE6FD] dark:from-[#075985] dark:to-[#0369A1]',
    outgoingText: 'text-slate-900 dark:text-white',
    swatch: ['#1D4ED8', '#06B6D4'],
    useBotanicalWallpaper: true,
  },
  'midnight-plum': {
    id: 'midnight-plum',
    name: 'Midnight Violet',
    headerBg: 'bg-gradient-to-r from-[#312E81] via-[#6D28D9] to-[#A21CAF]',
    accentBg: 'bg-[#7C3AED] hover:bg-[#6D28D9]',
    accentText: 'text-[#7C3AED] dark:text-violet-400',
    outgoingBubble: 'bg-gradient-to-br from-[#EDE9FE] to-[#DDD6FE] dark:from-[#5B21B6] dark:to-[#6D28D9]',
    outgoingText: 'text-slate-900 dark:text-white',
    swatch: ['#4338CA', '#A21CAF'],
    useBotanicalWallpaper: false,
  },
};
