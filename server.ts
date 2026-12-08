import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { WebSocket, WebSocketServer } from 'ws';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'store.json');
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

interface SavedContactRecord {
  id: string;
  name: string;
  phone: string;
  addedAt: string;
}

interface StoredUser {
  id: string;
  name: string;
  phone: string;
  about: string;
  avatar: string;
  pinHash?: string;
  contacts: SavedContactRecord[];
  createdAt: string;
  lastSeen: string;
}

interface PublicUser {
  id: string;
  name: string;
  phone: string;
  about: string;
  avatar: string;
  online: boolean;
  lastSeen: string;
}

interface PollOption {
  id: string;
  text: string;
  votes: string[];
}

interface LocationPayload {
  lat: number;
  lng: number;
  label: string;
}

interface SharedContactPayload {
  id: string;
  name: string;
  phone: string;
  avatar: string;
}

interface ChatMessage {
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

interface ChatRoom {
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

interface StatusItem {
  id: string;
  userId: string;
  mediaType: 'image' | 'video' | 'text';
  mediaUrl?: string;
  caption?: string;
  bgGradient?: string;
  createdAt: string;
  viewedBy: string[];
}

interface CallRecord {
  id: string;
  callerId: string;
  calleeId: string;
  mode: 'voice' | 'video';
  status: 'completed' | 'missed' | 'declined' | 'ringing';
  durationSec: number;
  createdAt: string;
}

interface StoreState {
  users: StoredUser[];
  rooms: ChatRoom[];
  statuses: StatusItem[];
  calls: CallRecord[];
}

const SEED_ASSETS = {
  communityAvatar: '/src/assets/images/avatar_mta_community_1796620951878.jpg',
};

const DEMO_USER_IDS = new Set(['u_bhit_shah_host', 'u_ayesha', 'u_hamza']);
const DEMO_ROOM_IDS = new Set(['room_bhit_shah_community']);
const DEMO_STATUS_IDS = new Set(['status_seed_1', 'status_seed_2']);

function normalizePhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('00')) return digits.slice(2);
  return digits;
}

function phonesMatch(a: string, b: string): boolean {
  const da = normalizePhoneDigits(a);
  const db = normalizePhoneDigits(b);
  if (da.length < 5 || db.length < 5) return false;
  if (da === db) return true;
  const trimLocalA = da.startsWith('0') && da.length >= 10 ? da.slice(1) : da;
  const trimLocalB = db.startsWith('0') && db.length >= 10 ? db.slice(1) : db;
  if (trimLocalA === trimLocalB) return true;
  if (da.length >= 10 && db.length >= 10 && da.slice(-10) === db.slice(-10)) return true;
  return false;
}

function createInitialStore(): StoreState {
  return {
    users: [],
    rooms: [],
    statuses: [],
    calls: [],
  };
}

function loadStore(): StoreState {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as StoreState;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.rooms)) {
        let migrated = false;

        // Remove any previously seeded demo accounts, rooms, or statuses
        const filteredUsers = parsed.users.filter((u) => !DEMO_USER_IDS.has(u.id));
        if (filteredUsers.length !== parsed.users.length) migrated = true;
        parsed.users = filteredUsers.map((u) => {
          if (!Array.isArray(u.contacts)) {
            migrated = true;
            return { ...u, contacts: [] };
          }
          return u;
        });

        const filteredRooms = parsed.rooms.filter((r) => !DEMO_ROOM_IDS.has(r.id));
        if (filteredRooms.length !== parsed.rooms.length) migrated = true;
        parsed.rooms = filteredRooms;

        const filteredStatuses = (parsed.statuses || []).filter(
          (s) => !DEMO_STATUS_IDS.has(s.id)
        );
        if (filteredStatuses.length !== (parsed.statuses || []).length) migrated = true;
        parsed.statuses = filteredStatuses;

        if (migrated) {
          fs.writeFileSync(DATA_FILE, JSON.stringify(parsed, null, 2), 'utf8');
        }
        return parsed;
      }
    }
  } catch {
    // Fallback to initial clean store
  }
  const initial = createInitialStore();
  fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf8');
  return initial;
}

const store: StoreState = loadStore();

let persistTimer: NodeJS.Timeout | null = null;
function schedulePersist() {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    try {
      fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to persist store:', err);
    }
  }, 250);
}

function createToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, iat: Date.now() }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
    };
    if (!decoded.uid) return null;
    const exists = store.users.some((u) => u.id === decoded.uid);
    return exists ? decoded.uid : null;
  } catch {
    return null;
  }
}

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPin(pin: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(pin, salt, 32);
  const storedBuf = Buffer.from(hash, 'hex');
  return derived.length === storedBuf.length && crypto.timingSafeEqual(derived, storedBuf);
}

const userSockets = new Map<string, Set<WebSocket>>();

function toPublicUser(u: StoredUser): PublicUser {
  const activeSockets = userSockets.get(u.id);
  return {
    id: u.id,
    name: u.name,
    phone: u.phone,
    about: u.about,
    avatar: u.avatar,
    online: Boolean(activeSockets && activeSockets.size > 0),
    lastSeen: u.lastSeen,
  };
}

function resolveUserContacts(user: StoredUser) {
  return (user.contacts || []).map((c) => {
    const matched = store.users.find((u) => phonesMatch(u.phone, c.phone));
    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      addedAt: c.addedAt,
      matchedUserId: matched?.id,
      matchedUser: matched ? toPublicUser(matched) : null,
    };
  });
}

function getVisibleUsersFor(uid: string): PublicUser[] {
  const me = store.users.find((u) => u.id === uid);
  if (!me) return [];
  const visibleIds = new Set<string>([uid]);
  for (const c of me.contacts || []) {
    const matched = store.users.find((u) => phonesMatch(u.phone, c.phone));
    if (matched) visibleIds.add(matched.id);
  }
  for (const r of store.rooms) {
    if (r.memberIds.includes(uid)) {
      for (const mId of r.memberIds) visibleIds.add(mId);
    }
  }
  return store.users.filter((u) => visibleIds.has(u.id)).map(toPublicUser);
}

function sendToUser(userId: string, event: string, data: unknown) {
  const sockets = userSockets.get(userId);
  if (!sockets) return;
  const payload = JSON.stringify({ event, data });
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

function broadcastToRoom(room: ChatRoom, event: string, data: unknown) {
  for (const memberId of room.memberIds) {
    sendToUser(memberId, event, data);
  }
}

function broadcastAll(event: string, data: unknown) {
  const payload = JSON.stringify({ event, data });
  for (const sockets of userSockets.values()) {
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    }
  }
}

const app = express();
app.use(express.json({ limit: '2mb' }));

// Allow exported standalone HTML (including file:// origin) to communicate with the server via Bearer auth
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

interface AuthedRequest extends Request {
  userId?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const bearer =
    typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
  const uid = verifyToken(bearer);
  if (!uid) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  req.userId = uid;
  next();
}

const ALLOWED_EXT = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.mp4',
  '.webm',
  '.mov',
  '.ogg',
  '.mp3',
  '.wav',
  '.m4a',
  '.pdf',
  '.txt',
  '.doc',
  '.docx',
  '.zip',
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeExt = ALLOWED_EXT.has(ext) ? ext : '.bin';
      cb(null, `${crypto.randomUUID()}${safeExt}`);
    },
  }),
  limits: { fileSize: 40 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok =
      file.mimetype.startsWith('image/') ||
      file.mimetype.startsWith('video/') ||
      file.mimetype.startsWith('audio/') ||
      file.mimetype === 'application/pdf' ||
      file.mimetype.startsWith('text/') ||
      file.mimetype === 'application/zip' ||
      file.mimetype === 'application/octet-stream';
    cb(null, ok);
  },
});

app.get('/uploads/:filename', (req, res) => {
  const rawName = String(req.params.filename || '');
  if (!/^[a-zA-Z0-9._-]+$/.test(rawName)) {
    res.status(400).json({ error: 'Invalid filename' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, rawName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  if (!fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found' });
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(resolved);
});

app.post('/api/auth/join', (req, res) => {
  const body = req.body as {
    name?: unknown;
    phone?: unknown;
    about?: unknown;
    avatar?: unknown;
    pin?: unknown;
  };
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 50) : '';
  const rawPhone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : '';
  const phoneDigits = normalizePhoneDigits(rawPhone);
  const about =
    typeof body.about === 'string' && body.about.trim()
      ? body.about.trim().slice(0, 140)
      : 'Available on MTA WhatsApp Bhit Shah';
  const avatar = typeof body.avatar === 'string' ? body.avatar.trim().slice(0, 300) : '';
  const pin = typeof body.pin === 'string' ? body.pin.trim() : '';

  if (!name || name.length < 2) {
    res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
    return;
  }
  if (phoneDigits.length < 6) {
    res.status(400).json({ error: 'Please enter your valid phone number (at least 6 digits).' });
    return;
  }

  const existing = store.users.find((u) => phonesMatch(u.phone, rawPhone));

  if (existing) {
    if (existing.pinHash) {
      if (!pin || !verifyPin(pin, existing.pinHash)) {
        res.status(401).json({
          error: 'This profile is PIN-protected. Please enter the correct PIN.',
          requiresPin: true,
        });
        return;
      }
    }
    existing.name = name;
    existing.about = about || existing.about;
    if (avatar && (avatar.startsWith('/uploads/') || avatar.startsWith('/src/assets/'))) {
      existing.avatar = avatar;
    }
    existing.lastSeen = new Date().toISOString();
    schedulePersist();
    broadcastAll('user:updated', toPublicUser(existing));
    res.json({ token: createToken(existing.id), user: toPublicUser(existing) });
    return;
  }

  const now = new Date().toISOString();
  const newUser: StoredUser = {
    id: `u_${crypto.randomUUID().slice(0, 8)}`,
    name,
    phone: rawPhone,
    about,
    avatar:
      avatar && (avatar.startsWith('/uploads/') || avatar.startsWith('/src/assets/'))
        ? avatar
        : '',
    pinHash: pin ? hashPin(pin) : undefined,
    contacts: [],
    createdAt: now,
    lastSeen: now,
  };
  store.users.push(newUser);

  store.rooms.push({
    id: `room_self_${newUser.id}`,
    type: 'direct',
    name: `${newUser.name} (You)`,
    description: 'Your personal notes, saved photos, videos, and voice memos',
    avatar: newUser.avatar,
    memberIds: [newUser.id],
    createdBy: newUser.id,
    createdAt: now,
    messages: [],
  });

  schedulePersist();

  // Notify anyone who already saved this phone number in their Contacts
  const pubNewUser = toPublicUser(newUser);
  for (const other of store.users) {
    if (other.id !== newUser.id && other.contacts.some((c) => phonesMatch(c.phone, newUser.phone))) {
      sendToUser(other.id, 'contacts:updated', {
        contacts: resolveUserContacts(other),
        user: pubNewUser,
      });
    }
  }

  res.status(201).json({ token: createToken(newUser.id), user: pubNewUser });
});

app.get('/api/bootstrap', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const me = store.users.find((u) => u.id === uid);
  if (!me) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const nowMs = Date.now();
  const myRooms = store.rooms
    .filter((r) => r.memberIds.includes(uid))
    .map((r) => ({
      ...r,
      messages: r.messages.filter((m) => !m.expiresAt || m.expiresAt > nowMs),
    }));

  const visibleUsers = getVisibleUsersFor(uid);
  const visibleUserIds = new Set(visibleUsers.map((u) => u.id));
  const myCalls = store.calls.filter((c) => c.callerId === uid || c.calleeId === uid);
  const myStatuses = store.statuses.filter((s) => visibleUserIds.has(s.userId));

  res.json({
    me: toPublicUser(me),
    users: visibleUsers,
    contacts: resolveUserContacts(me),
    rooms: myRooms,
    statuses: myStatuses,
    calls: myCalls,
  });
});

app.get('/api/contacts', requireAuth, (req: AuthedRequest, res) => {
  const me = store.users.find((u) => u.id === req.userId!);
  if (!me) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  res.json({ contacts: resolveUserContacts(me) });
});

app.post('/api/contacts', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const me = store.users.find((u) => u.id === uid);
  if (!me) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const body = req.body as { name?: unknown; phone?: unknown };
  const contactName = typeof body.name === 'string' ? body.name.trim().slice(0, 60) : '';
  const contactPhone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : '';
  if (!contactName || normalizePhoneDigits(contactPhone).length < 5) {
    res.status(400).json({ error: 'Please enter both contact name and valid phone number.' });
    return;
  }

  let saved = me.contacts.find((c) => phonesMatch(c.phone, contactPhone));
  if (saved) {
    saved.name = contactName;
    saved.phone = contactPhone;
  } else {
    saved = {
      id: `ct_${crypto.randomUUID().slice(0, 8)}`,
      name: contactName,
      phone: contactPhone,
      addedAt: new Date().toISOString(),
    };
    me.contacts.push(saved);
  }

  const matchedUser = store.users.find(
    (u) => u.id !== uid && phonesMatch(u.phone, contactPhone)
  );
  let room: ChatRoom | null = null;

  if (matchedUser) {
    room =
      store.rooms.find(
        (r) =>
          r.type === 'direct' &&
          r.memberIds.length === 2 &&
          r.memberIds.includes(uid) &&
          r.memberIds.includes(matchedUser.id)
      ) || null;
    if (!room) {
      room = {
        id: `room_dm_${crypto.randomUUID().slice(0, 8)}`,
        type: 'direct',
        name: matchedUser.name,
        avatar: matchedUser.avatar,
        memberIds: [uid, matchedUser.id],
        createdBy: uid,
        createdAt: new Date().toISOString(),
        messages: [],
      };
      store.rooms.push(room);
      broadcastToRoom(room, 'room:created', room);
      sendToUser(matchedUser.id, 'user:joined', toPublicUser(me));
    }
  }

  schedulePersist();
  const resolvedList = resolveUserContacts(me);
  const resolvedContact = resolvedList.find((c) => c.id === saved!.id);

  res.status(201).json({
    contact: resolvedContact,
    contacts: resolvedList,
    matchedUser: matchedUser ? toPublicUser(matchedUser) : null,
    room,
  });
});

app.delete('/api/contacts/:id', requireAuth, (req: AuthedRequest, res) => {
  const me = store.users.find((u) => u.id === req.userId!);
  if (!me) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const id = String(req.params.id || '');
  me.contacts = me.contacts.filter((c) => c.id !== id);
  schedulePersist();
  res.json({ contacts: resolveUserContacts(me) });
});

app.patch('/api/me', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const me = store.users.find((u) => u.id === uid);
  if (!me) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const body = req.body as {
    name?: unknown;
    about?: unknown;
    avatar?: unknown;
    newPin?: unknown;
  };
  if (typeof body.name === 'string' && body.name.trim().length >= 2) {
    me.name = body.name.trim().slice(0, 50);
  }
  if (typeof body.about === 'string') {
    me.about = body.about.trim().slice(0, 140);
  }
  if (
    typeof body.avatar === 'string' &&
    (body.avatar.startsWith('/uploads/') || body.avatar.startsWith('/src/assets/') || body.avatar === '')
  ) {
    me.avatar = body.avatar;
  }
  if (typeof body.newPin === 'string') {
    const trimmed = body.newPin.trim();
    me.pinHash = trimmed ? hashPin(trimmed) : undefined;
  }
  me.lastSeen = new Date().toISOString();
  schedulePersist();
  const pub = toPublicUser(me);
  broadcastAll('user:updated', pub);
  res.json({ user: pub });
});

app.post('/api/upload', requireAuth, upload.single('file'), (req: AuthedRequest, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No valid media file uploaded' });
    return;
  }
  res.json({
    url: `/uploads/${req.file.filename}`,
    mimeType: req.file.mimetype,
    fileName: req.file.originalname,
    size: req.file.size,
  });
});

app.post('/api/rooms/direct', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const body = req.body as { targetUserId?: unknown; phone?: unknown };
  const targetUserId = typeof body.targetUserId === 'string' ? body.targetUserId : '';
  const targetPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const target = targetUserId
    ? store.users.find((u) => u.id === targetUserId)
    : targetPhone
    ? store.users.find((u) => phonesMatch(u.phone, targetPhone))
    : undefined;
  if (!target) {
    res.status(404).json({ error: 'Contact has not joined MTA WhatsApp Bhit Shah yet.' });
    return;
  }

  if (target.id === uid) {
    let selfRoom = store.rooms.find(
      (r) => r.type === 'direct' && r.memberIds.length === 1 && r.memberIds[0] === uid
    );
    if (!selfRoom) {
      selfRoom = {
        id: `room_self_${uid}`,
        type: 'direct',
        name: `${target.name} (You)`,
        avatar: target.avatar,
        memberIds: [uid],
        createdBy: uid,
        createdAt: new Date().toISOString(),
        messages: [],
      };
      store.rooms.push(selfRoom);
      schedulePersist();
    }
    res.json({ room: selfRoom });
    return;
  }

  let existing = store.rooms.find(
    (r) =>
      r.type === 'direct' &&
      r.memberIds.length === 2 &&
      r.memberIds.includes(uid) &&
      r.memberIds.includes(target.id)
  );

  if (!existing) {
    existing = {
      id: `room_dm_${crypto.randomUUID().slice(0, 8)}`,
      type: 'direct',
      name: target.name,
      avatar: target.avatar,
      memberIds: [uid, target.id],
      createdBy: uid,
      createdAt: new Date().toISOString(),
      messages: [],
    };
    store.rooms.push(existing);
    schedulePersist();
    broadcastToRoom(existing, 'room:created', existing);
    const me = store.users.find((u) => u.id === uid);
    if (me) {
      sendToUser(target.id, 'user:joined', toPublicUser(me));
    }
  }

  res.json({ room: existing });
});

app.post('/api/rooms/group', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const body = req.body as {
    name?: unknown;
    description?: unknown;
    memberIds?: unknown;
    type?: unknown;
  };
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 60) : '';
  const description =
    typeof body.description === 'string' ? body.description.trim().slice(0, 160) : '';
  const rawMembers = Array.isArray(body.memberIds) ? body.memberIds : [];
  const validMembers = rawMembers.filter(
    (id): id is string => typeof id === 'string' && store.users.some((u) => u.id === id)
  );
  const memberSet = Array.from(new Set([uid, ...validMembers]));

  if (!name || name.length < 2) {
    res.status(400).json({ error: 'Group name must be at least 2 characters' });
    return;
  }

  const room: ChatRoom = {
    id: `room_grp_${crypto.randomUUID().slice(0, 8)}`,
    type: body.type === 'channel' ? 'channel' : 'group',
    name,
    description,
    avatar: SEED_ASSETS.communityAvatar,
    memberIds: memberSet,
    createdBy: uid,
    createdAt: new Date().toISOString(),
    messages: [],
  };

  store.rooms.push(room);
  schedulePersist();
  broadcastToRoom(room, 'room:created', room);
  res.status(201).json({ room });
});

app.post('/api/statuses', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const body = req.body as {
    mediaType?: unknown;
    mediaUrl?: unknown;
    caption?: unknown;
    bgGradient?: unknown;
  };
  const mediaType =
    body.mediaType === 'image' || body.mediaType === 'video' ? body.mediaType : 'text';
  const mediaUrl =
    typeof body.mediaUrl === 'string' &&
    (body.mediaUrl.startsWith('/uploads/') ||
      body.mediaUrl.startsWith('/src/assets/') ||
      body.mediaUrl.startsWith('/assets/'))
      ? body.mediaUrl
      : undefined;
  const caption = typeof body.caption === 'string' ? body.caption.trim().slice(0, 240) : '';
  const bgGradient =
    typeof body.bgGradient === 'string' ? body.bgGradient.slice(0, 180) : undefined;

  if (mediaType === 'text' && !caption) {
    res.status(400).json({ error: 'Please write text for your status' });
    return;
  }
  if ((mediaType === 'image' || mediaType === 'video') && !mediaUrl) {
    res.status(400).json({ error: 'Please upload a photo or video for your status' });
    return;
  }

  const statusItem: StatusItem = {
    id: `status_${crypto.randomUUID().slice(0, 8)}`,
    userId: uid,
    mediaType,
    mediaUrl,
    caption,
    bgGradient,
    createdAt: new Date().toISOString(),
    viewedBy: [uid],
  };

  store.statuses.unshift(statusItem);
  schedulePersist();
  broadcastAll('status:new', statusItem);
  res.status(201).json({ status: statusItem });
});

app.post('/api/statuses/:id/view', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const st = store.statuses.find((s) => s.id === req.params.id);
  if (!st) {
    res.status(404).json({ error: 'Status not found' });
    return;
  }
  if (!st.viewedBy.includes(uid)) {
    st.viewedBy.push(uid);
    schedulePersist();
  }
  res.json({ status: st });
});

const SINGLE_DIST_DIR = path.resolve(ROOT_DIR, 'dist-single');
let cachedSingleHtmlTemplate: string | null = null;
let buildingSingleHtml: Promise<string> | null = null;

function mimeFromExt(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.gif') return 'image/gif';
  if (ext === '.mp4') return 'video/mp4';
  if (ext === '.webm') return 'audio/webm';
  if (ext === '.ogg') return 'audio/ogg';
  if (ext === '.mp3') return 'audio/mpeg';
  if (ext === '.wav') return 'audio/wav';
  if (ext === '.pdf') return 'application/pdf';
  return 'application/octet-stream';
}

function fileToDataUri(absPath: string): string | null {
  try {
    if (!fs.existsSync(absPath)) return null;
    const buf = fs.readFileSync(absPath);
    return `data:${mimeFromExt(absPath)};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

function safeJsonForHtml(val: unknown): string {
  return JSON.stringify(val).replace(/</g, '\\u003c');
}

async function getSingleHtmlTemplate(): Promise<string> {
  if (cachedSingleHtmlTemplate) return cachedSingleHtmlTemplate;
  if (buildingSingleHtml) return buildingSingleHtml;

  buildingSingleHtml = (async () => {
    const { build } = await import('vite');
    await build({
      configFile: path.resolve(ROOT_DIR, 'vite.config.ts'),
      logLevel: 'silent',
      base: './',
      build: {
        outDir: SINGLE_DIST_DIR,
        emptyOutDir: true,
        cssCodeSplit: false,
        rollupOptions: {
          output: {
            inlineDynamicImports: true,
          },
        },
      },
    });

    let html = fs.readFileSync(path.resolve(SINGLE_DIST_DIR, 'index.html'), 'utf8');

    html = html.replace(/<link\s+[^>]*rel=["']manifest["'][^>]*>/gi, '');

    html = html.replace(
      /<link\s+[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi,
      (match, href: string) => {
        const rel = href.replace(/^\.?\/+/, '');
        const cssPath = path.resolve(SINGLE_DIST_DIR, rel);
        if (fs.existsSync(cssPath)) {
          const css = fs.readFileSync(cssPath, 'utf8').replace(/<\/(style)/gi, '<\\/$1');
          return `<style>${css}</style>`;
        }
        return match;
      }
    );

    html = html.replace(
      /<script\s+[^>]*src=["']([^"']+)["'][^>]*><\/script>/gi,
      (match, src: string) => {
        const rel = src.replace(/^\.?\/+/, '');
        const jsPath = path.resolve(SINGLE_DIST_DIR, rel);
        if (fs.existsSync(jsPath)) {
          const js = fs.readFileSync(jsPath, 'utf8').replace(/<\/(script)/gi, '<\\/$1');
          return `<script type="module">${js}</script>`;
        }
        return match;
      }
    );

    cachedSingleHtmlTemplate = html;
    return html;
  })();

  try {
    return await buildingSingleHtml;
  } finally {
    buildingSingleHtml = null;
  }
}

app.get('/api/export-app-html', requireAuth, async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const me = store.users.find((u) => u.id === uid);
  if (!me) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  try {
    const templateHtml = await getSingleHtmlTemplate();
    const nowMs = Date.now();
    const myRooms = store.rooms
      .filter((r) => r.memberIds.includes(uid))
      .map((r) => ({
        ...r,
        messages: r.messages.filter((m) => !m.expiresAt || m.expiresAt > nowMs),
      }));
    const visibleUsers = getVisibleUsersFor(uid);
    const visibleUserIds = new Set(visibleUsers.map((u) => u.id));
    const myCalls = store.calls.filter((c) => c.callerId === uid || c.calleeId === uid);
    const myStatuses = store.statuses.filter((s) => visibleUserIds.has(s.userId));

    const assetMap: Record<string, string> = {};
    const coreAssets: Array<[string, string]> = [
      [
        '/assets/aistudio/FB_IMG_1682849634466_42fc9d06.jpg',
        path.resolve(ROOT_DIR, 'public/assets/aistudio/FB_IMG_1682849634466_42fc9d06.jpg'),
      ],
      [
        '/src/assets/images/avatar_mta_community_1796620951878.jpg',
        path.resolve(ROOT_DIR, 'src/assets/images/avatar_mta_community_1796620951878.jpg'),
      ],
      [
        '/src/assets/images/whatsapp_chat_wallpaper_1796620951221.jpg',
        path.resolve(ROOT_DIR, 'src/assets/images/whatsapp_chat_wallpaper_1796620951221.jpg'),
      ],
    ];

    let totalEmbeddedBytes = 0;
    const MAX_EMBED_BYTES = 10 * 1024 * 1024;

    for (const [urlKey, absPath] of coreAssets) {
      const uri = fileToDataUri(absPath);
      if (uri) {
        assetMap[urlKey] = uri;
        totalEmbeddedBytes += uri.length;
      }
    }

    const mediaRefs = new Set<string>();
    for (const u of visibleUsers) {
      if (u.avatar && u.avatar.startsWith('/uploads/')) mediaRefs.add(u.avatar);
    }
    for (const r of myRooms) {
      for (const m of r.messages) {
        if (m.mediaUrl && m.mediaUrl.startsWith('/uploads/')) mediaRefs.add(m.mediaUrl);
      }
    }
    for (const st of myStatuses) {
      if (st.mediaUrl && st.mediaUrl.startsWith('/uploads/')) mediaRefs.add(st.mediaUrl);
    }

    for (const ref of mediaRefs) {
      const fname = ref.replace('/uploads/', '');
      if (!/^[a-zA-Z0-9._-]+$/.test(fname)) continue;
      const resolved = path.resolve(UPLOADS_DIR, fname);
      if (!resolved.startsWith(UPLOADS_DIR + path.sep)) continue;
      const uri = fileToDataUri(resolved);
      if (uri && totalEmbeddedBytes + uri.length <= MAX_EMBED_BYTES) {
        assetMap[ref] = uri;
        totalEmbeddedBytes += uri.length;
      }
    }

    const envAppUrl =
      process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
        ? process.env.APP_URL
        : '';
    const hostProto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : req.protocol;
    const reqOrigin = req.get('host') ? `${hostProto}://${req.get('host')}` : '';
    const serverOrigin = envAppUrl || reqOrigin;

    const snapshot = {
      exportedAt: new Date().toISOString(),
      me: toPublicUser(me),
      users: visibleUsers,
      contacts: resolveUserContacts(me),
      rooms: myRooms,
      statuses: myStatuses,
      calls: myCalls,
    };

    const injectedHead = `<script>
window.__MTA_SERVER_URL__ = ${safeJsonForHtml(serverOrigin)};
window.__MTA_ASSET_MAP__ = ${safeJsonForHtml(assetMap)};
window.__MTA_INITIAL_SNAPSHOT__ = ${safeJsonForHtml(snapshot)};
</script>`;

    const finalHtml = templateHtml.replace('</head>', () => `${injectedHead}\n</head>`);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="MTA-WhatsApp-Bhit-Shah.html"'
    );
    res.send(finalHtml);
  } catch (err) {
    console.error('Failed to build standalone HTML:', err);
    res.status(500).json({ error: 'Could not build standalone HTML package.' });
  }
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws, req) => {
  const reqUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
  const token = reqUrl.searchParams.get('token') || '';
  const userId = verifyToken(token);

  if (!userId) {
    ws.close(4001, 'Unauthorized');
    return;
  }

  let sockets = userSockets.get(userId);
  if (!sockets) {
    sockets = new Set();
    userSockets.set(userId, sockets);
  }
  sockets.add(ws);

  const userRecord = store.users.find((u) => u.id === userId);
  if (userRecord) {
    userRecord.lastSeen = new Date().toISOString();
    broadcastAll('presence:update', {
      userId,
      online: true,
      lastSeen: userRecord.lastSeen,
    });
  }

  ws.on('message', (raw) => {
    try {
      const parsed = JSON.parse(String(raw)) as {
        event?: string;
        data?: Record<string, unknown>;
      };
      const evt = parsed.event;
      const data = parsed.data || {};
      if (!evt) return;

      if (evt === 'message:send') {
        const roomId = typeof data.roomId === 'string' ? data.roomId : '';
        const room = store.rooms.find((r) => r.id === roomId && r.memberIds.includes(userId));
        if (!room) return;

        const msgType =
          data.type === 'image' ||
          data.type === 'video' ||
          data.type === 'audio' ||
          data.type === 'file' ||
          data.type === 'poll' ||
          data.type === 'sticker' ||
          data.type === 'location' ||
          data.type === 'contact'
            ? data.type
            : 'text';

        const text = typeof data.text === 'string' ? data.text.trim().slice(0, 4000) : '';
        const mediaUrl =
          typeof data.mediaUrl === 'string' &&
          (data.mediaUrl.startsWith('/uploads/') ||
            data.mediaUrl.startsWith('/src/assets/') ||
            data.mediaUrl.startsWith('/assets/'))
            ? data.mediaUrl
            : undefined;

        const clientMsgId =
          typeof data.id === 'string' && /^[a-zA-Z0-9_-]{4,64}$/.test(data.id)
            ? data.id
            : `msg_${crypto.randomUUID().slice(0, 10)}`;

        if (room.messages.some((m) => m.id === clientMsgId)) return;

        const expiresInSec =
          typeof data.expiresInSec === 'number' && data.expiresInSec > 0
            ? data.expiresInSec
            : 0;

        let location: LocationPayload | undefined;
        if (msgType === 'location' && data.location && typeof data.location === 'object') {
          const loc = data.location as { lat?: unknown; lng?: unknown; label?: unknown };
          if (typeof loc.lat === 'number' && typeof loc.lng === 'number') {
            location = {
              lat: Number(loc.lat.toFixed(6)),
              lng: Number(loc.lng.toFixed(6)),
              label: typeof loc.label === 'string' ? loc.label.slice(0, 120) : 'Shared Location',
            };
          }
        }

        let sharedContact: SharedContactPayload | undefined;
        if (
          msgType === 'contact' &&
          data.sharedContact &&
          typeof data.sharedContact === 'object'
        ) {
          const c = data.sharedContact as {
            id?: unknown;
            name?: unknown;
            phone?: unknown;
            avatar?: unknown;
          };
          if (typeof c.id === 'string' && typeof c.name === 'string') {
            sharedContact = {
              id: c.id.slice(0, 64),
              name: c.name.slice(0, 60),
              phone: typeof c.phone === 'string' ? c.phone.slice(0, 40) : '',
              avatar: typeof c.avatar === 'string' ? c.avatar.slice(0, 300) : '',
            };
          }
        }

        const msg: ChatMessage = {
          id: clientMsgId,
          roomId,
          senderId: userId,
          type: msgType,
          text,
          mediaUrl,
          fileName: typeof data.fileName === 'string' ? data.fileName.slice(0, 160) : undefined,
          fileSize: typeof data.fileSize === 'number' ? data.fileSize : undefined,
          durationSec: typeof data.durationSec === 'number' ? data.durationSec : undefined,
          waveform: Array.isArray(data.waveform)
            ? data.waveform.filter((n): n is number => typeof n === 'number').slice(0, 40)
            : undefined,
          pollQuestion:
            typeof data.pollQuestion === 'string'
              ? data.pollQuestion.trim().slice(0, 240)
              : undefined,
          pollOptions: Array.isArray(data.pollOptions)
            ? data.pollOptions
                .filter(
                  (o): o is { id: string; text: string } =>
                    Boolean(o && typeof o.text === 'string' && o.text.trim())
                )
                .slice(0, 6)
                .map((o, idx) => ({
                  id: typeof o.id === 'string' ? o.id : `opt_${idx}`,
                  text: o.text.trim().slice(0, 100),
                  votes: [],
                }))
            : undefined,
          location,
          sharedContact,
          replyToId: typeof data.replyToId === 'string' ? data.replyToId : undefined,
          reactions: {},
          starredBy: [],
          readBy: [userId],
          expiresAt: expiresInSec > 0 ? Date.now() + expiresInSec * 1000 : undefined,
          createdAt: new Date().toISOString(),
        };

        room.messages.push(msg);
        if (room.messages.length > 500) {
          room.messages = room.messages.slice(-500);
        }
        schedulePersist();
        broadcastToRoom(room, 'message:new', msg);
      } else if (evt === 'message:edit') {
        const roomId = typeof data.roomId === 'string' ? data.roomId : '';
        const messageId = typeof data.messageId === 'string' ? data.messageId : '';
        const newText = typeof data.text === 'string' ? data.text.trim().slice(0, 4000) : '';
        const room = store.rooms.find((r) => r.id === roomId && r.memberIds.includes(userId));
        const msg = room?.messages.find((m) => m.id === messageId);
        if (!room || !msg || msg.senderId !== userId || msg.deleted || !newText) return;

        msg.text = newText;
        msg.edited = true;
        schedulePersist();
        broadcastToRoom(room, 'message:updated', msg);
      } else if (evt === 'message:react') {
        const roomId = typeof data.roomId === 'string' ? data.roomId : '';
        const messageId = typeof data.messageId === 'string' ? data.messageId : '';
        const emoji = typeof data.emoji === 'string' ? data.emoji.slice(0, 8) : '';
        const room = store.rooms.find((r) => r.id === roomId && r.memberIds.includes(userId));
        const msg = room?.messages.find((m) => m.id === messageId);
        if (!room || !msg || !emoji) return;

        const current = msg.reactions[emoji] || [];
        if (current.includes(userId)) {
          msg.reactions[emoji] = current.filter((id) => id !== userId);
          if (msg.reactions[emoji].length === 0) delete msg.reactions[emoji];
        } else {
          msg.reactions[emoji] = [...current, userId];
        }
        schedulePersist();
        broadcastToRoom(room, 'message:updated', msg);
      } else if (evt === 'message:star') {
        const roomId = typeof data.roomId === 'string' ? data.roomId : '';
        const messageId = typeof data.messageId === 'string' ? data.messageId : '';
        const room = store.rooms.find((r) => r.id === roomId && r.memberIds.includes(userId));
        const msg = room?.messages.find((m) => m.id === messageId);
        if (!room || !msg) return;

        if (msg.starredBy.includes(userId)) {
          msg.starredBy = msg.starredBy.filter((id) => id !== userId);
        } else {
          msg.starredBy.push(userId);
        }
        schedulePersist();
        sendToUser(userId, 'message:updated', msg);
      } else if (evt === 'message:delete') {
        const roomId = typeof data.roomId === 'string' ? data.roomId : '';
        const messageId = typeof data.messageId === 'string' ? data.messageId : '';
        const room = store.rooms.find((r) => r.id === roomId && r.memberIds.includes(userId));
        const msg = room?.messages.find((m) => m.id === messageId);
        if (!room || !msg || msg.senderId !== userId) return;

        msg.deleted = true;
        msg.text = 'This message was deleted';
        msg.mediaUrl = undefined;
        msg.location = undefined;
        msg.sharedContact = undefined;
        schedulePersist();
        broadcastToRoom(room, 'message:updated', msg);
      } else if (evt === 'message:read') {
        const roomId = typeof data.roomId === 'string' ? data.roomId : '';
        const room = store.rooms.find((r) => r.id === roomId && r.memberIds.includes(userId));
        if (!room) return;
        let changed = false;
        for (const msg of room.messages) {
          if (!msg.readBy.includes(userId)) {
            msg.readBy.push(userId);
            changed = true;
          }
        }
        if (changed) {
          schedulePersist();
          broadcastToRoom(room, 'room:read', { roomId, userId });
        }
      } else if (evt === 'poll:vote') {
        const roomId = typeof data.roomId === 'string' ? data.roomId : '';
        const messageId = typeof data.messageId === 'string' ? data.messageId : '';
        const optionId = typeof data.optionId === 'string' ? data.optionId : '';
        const room = store.rooms.find((r) => r.id === roomId && r.memberIds.includes(userId));
        const msg = room?.messages.find((m) => m.id === messageId && m.type === 'poll');
        if (!room || !msg || !msg.pollOptions) return;

        msg.pollOptions = msg.pollOptions.map((opt) => {
          const withoutUser = opt.votes.filter((id) => id !== userId);
          return opt.id === optionId
            ? { ...opt, votes: [...withoutUser, userId] }
            : { ...opt, votes: withoutUser };
        });
        schedulePersist();
        broadcastToRoom(room, 'message:updated', msg);
      } else if (evt === 'typing:update') {
        const roomId = typeof data.roomId === 'string' ? data.roomId : '';
        const state = data.state === 'typing' || data.state === 'recording' ? data.state : 'idle';
        const room = store.rooms.find((r) => r.id === roomId && r.memberIds.includes(userId));
        if (!room) return;
        for (const memberId of room.memberIds) {
          if (memberId !== userId) {
            sendToUser(memberId, 'typing:update', { roomId, userId, state });
          }
        }
      } else if (
        evt === 'call:offer' ||
        evt === 'call:answer' ||
        evt === 'call:ice' ||
        evt === 'call:reject' ||
        evt === 'call:end'
      ) {
        const targetUserId = typeof data.targetUserId === 'string' ? data.targetUserId : '';
        if (!targetUserId) return;

        if (evt === 'call:offer') {
          const callRecord: CallRecord = {
            id: typeof data.callId === 'string' ? data.callId : `call_${Date.now()}`,
            callerId: userId,
            calleeId: targetUserId,
            mode: data.mode === 'video' ? 'video' : 'voice',
            status: 'ringing',
            durationSec: 0,
            createdAt: new Date().toISOString(),
          };
          store.calls.unshift(callRecord);
          if (store.calls.length > 100) store.calls = store.calls.slice(0, 100);
          schedulePersist();
          sendToUser(userId, 'call:logged', callRecord);
          sendToUser(targetUserId, 'call:logged', callRecord);
        } else if (evt === 'call:reject' || evt === 'call:end') {
          const callId = typeof data.callId === 'string' ? data.callId : '';
          const rec = store.calls.find((c) => c.id === callId);
          if (rec) {
            rec.status =
              evt === 'call:reject'
                ? 'declined'
                : typeof data.durationSec === 'number' && data.durationSec > 0
                ? 'completed'
                : 'missed';
            rec.durationSec = typeof data.durationSec === 'number' ? data.durationSec : 0;
            schedulePersist();
            sendToUser(rec.callerId, 'call:logged', rec);
            sendToUser(rec.calleeId, 'call:logged', rec);
          }
        }

        sendToUser(targetUserId, evt, { ...data, fromUserId: userId });
      }
    } catch {
      // Ignore malformed packets
    }
  });

  ws.on('close', () => {
    const set = userSockets.get(userId);
    if (set) {
      set.delete(ws);
      if (set.size === 0) {
        userSockets.delete(userId);
        const rec = store.users.find((u) => u.id === userId);
        if (rec) {
          rec.lastSeen = new Date().toISOString();
          schedulePersist();
          broadcastAll('presence:update', {
            userId,
            online: false,
            lastSeen: rec.lastSeen,
          });
        }
      }
    }
  });
});

async function startServer() {
  const isProd =
    process.env.NODE_ENV === 'production' &&
    fs.existsSync(path.resolve(ROOT_DIR, 'dist/index.html'));
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`MTA WhatsApp Bhit Shah server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
