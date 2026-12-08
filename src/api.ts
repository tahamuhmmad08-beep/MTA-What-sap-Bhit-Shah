import type {
  CallRecord,
  ChatRoom,
  SavedContact,
  StatusItem,
  User,
} from './types';

export interface StandaloneSnapshot {
  exportedAt: string;
  me: User;
  users: User[];
  contacts: SavedContact[];
  rooms: ChatRoom[];
  statuses: StatusItem[];
  calls: CallRecord[];
}

declare global {
  interface Window {
    __MTA_SERVER_URL__?: string;
    __MTA_ASSET_MAP__?: Record<string, string>;
    __MTA_INITIAL_SNAPSHOT__?: StandaloneSnapshot;
  }
}

export function getServerOrigin(): string {
  if (typeof window === 'undefined') return '';
  const injected = window.__MTA_SERVER_URL__;
  if (injected && typeof injected === 'string' && injected.startsWith('http')) {
    return injected.replace(/\/$/, '');
  }
  return '';
}

export function apiUrl(path: string): string {
  if (!path) return path;
  if (!path.startsWith('/')) return path;
  const base = getServerOrigin();
  return base ? `${base}${path}` : path;
}

export function resolveAsset(path?: string | null): string {
  if (!path) return '';
  if (typeof window !== 'undefined' && window.__MTA_ASSET_MAP__?.[path]) {
    return window.__MTA_ASSET_MAP__[path];
  }
  return apiUrl(path);
}

export function buildWsUrl(token: string): string {
  const base = getServerOrigin();
  if (base) {
    const u = new URL(base);
    const proto = u.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${u.host}/ws?token=${encodeURIComponent(token)}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
}

export function getInviteShareUrl(): string {
  const base = getServerOrigin();
  if (base) return base;
  return window.location.href;
}

export function getStandaloneSnapshot(): StandaloneSnapshot | null {
  if (typeof window === 'undefined') return null;
  return window.__MTA_INITIAL_SNAPSHOT__ || null;
}

export function isFileProtocol(): boolean {
  return typeof window !== 'undefined' && window.location.protocol === 'file:';
}
