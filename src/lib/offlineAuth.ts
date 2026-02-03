import { openDB, IDBPDatabase } from 'idb';

const AUTH_DB_NAME = 'facelect-offline-auth';
const AUTH_DB_VERSION = 1;

export interface OfflineUser {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: number;
  lastLoginAt: number;
  syncedWithCloud: boolean;
}

export interface OfflineSession {
  userId: string;
  email: string;
  token: string;
  expiresAt: number;
  createdAt: number;
}

let authDbInstance: IDBPDatabase | null = null;

async function getAuthDB(): Promise<IDBPDatabase> {
  if (authDbInstance) return authDbInstance;

  authDbInstance = await openDB(AUTH_DB_NAME, AUTH_DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('users')) {
        const usersStore = db.createObjectStore('users', { keyPath: 'id' });
        usersStore.createIndex('by-email', 'email', { unique: true });
      }
      if (!db.objectStoreNames.contains('sessions')) {
        db.createObjectStore('sessions', { keyPath: 'token' });
      }
    },
  });

  return authDbInstance;
}

// Simple hash function for offline password storage (not for production security)
async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Generate a random token
function generateToken(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Register a new offline user
export async function registerOfflineUser(email: string, password: string): Promise<OfflineUser> {
  const db = await getAuthDB();

  // Check if email already exists
  const existing = await db.getFromIndex('users', 'by-email', email);
  if (existing) {
    throw new Error('Un compte existe déjà avec cet email');
  }

  const passwordHash = await hashPassword(password);
  const user: OfflineUser = {
    id: crypto.randomUUID(),
    email,
    passwordHash,
    createdAt: Date.now(),
    lastLoginAt: Date.now(),
    syncedWithCloud: false,
  };

  await db.put('users', user);
  return user;
}

// Login with offline credentials
export async function loginOffline(
  email: string,
  password: string
): Promise<{ user: OfflineUser; session: OfflineSession }> {
  const db = await getAuthDB();

  const user = (await db.getFromIndex('users', 'by-email', email)) as OfflineUser | undefined;
  if (!user) {
    throw new Error('Email ou mot de passe incorrect');
  }

  const passwordHash = await hashPassword(password);
  if (user.passwordHash !== passwordHash) {
    throw new Error('Email ou mot de passe incorrect');
  }

  // Update last login
  user.lastLoginAt = Date.now();
  await db.put('users', user);

  // Create session
  const session: OfflineSession = {
    userId: user.id,
    email: user.email,
    token: generateToken(),
    expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30 days
    createdAt: Date.now(),
  };

  await db.put('sessions', session);

  // Store current session token
  localStorage.setItem('facelect-offline-token', session.token);

  return { user, session };
}

// Get current offline session
export async function getCurrentOfflineSession(): Promise<{
  user: OfflineUser;
  session: OfflineSession;
} | null> {
  const token = localStorage.getItem('facelect-offline-token');
  if (!token) return null;

  const db = await getAuthDB();
  const session = (await db.get('sessions', token)) as OfflineSession | undefined;

  if (!session || session.expiresAt < Date.now()) {
    localStorage.removeItem('facelect-offline-token');
    if (session) await db.delete('sessions', token);
    return null;
  }

  const user = (await db.get('users', session.userId)) as OfflineUser | undefined;
  if (!user) {
    localStorage.removeItem('facelect-offline-token');
    await db.delete('sessions', token);
    return null;
  }

  return { user, session };
}

// Logout offline session
export async function logoutOffline(): Promise<void> {
  const token = localStorage.getItem('facelect-offline-token');
  if (token) {
    const db = await getAuthDB();
    await db.delete('sessions', token);
    localStorage.removeItem('facelect-offline-token');
  }
}

// Get all offline users (for sync purposes)
export async function getAllOfflineUsers(): Promise<OfflineUser[]> {
  const db = await getAuthDB();
  return db.getAll('users');
}

// Mark user as synced with cloud
export async function markUserSynced(userId: string): Promise<void> {
  const db = await getAuthDB();
  const user = (await db.get('users', userId)) as OfflineUser | undefined;
  if (user) {
    user.syncedWithCloud = true;
    await db.put('users', user);
  }
}

// Get offline user by email
export async function getOfflineUserByEmail(email: string): Promise<OfflineUser | undefined> {
  const db = await getAuthDB();
  return db.getFromIndex('users', 'by-email', email) as Promise<OfflineUser | undefined>;
}

// Update offline user from cloud data
export async function syncUserFromCloud(cloudUserId: string, email: string): Promise<void> {
  const db = await getAuthDB();
  
  const existing = await db.getFromIndex('users', 'by-email', email) as OfflineUser | undefined;
  if (existing) {
    // Update existing user with cloud ID
    existing.id = cloudUserId;
    existing.syncedWithCloud = true;
    await db.put('users', existing);
  }
}

// Check if there are unsynced users
export async function hasUnsyncedUsers(): Promise<boolean> {
  const users = await getAllOfflineUsers();
  return users.some((u) => !u.syncedWithCloud);
}
