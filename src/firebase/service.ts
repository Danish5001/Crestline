import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  increment,
} from 'firebase/firestore';
import { signInWithPopup, signOut } from 'firebase/auth';
import { auth, db, googleProvider } from './config';
import {
  countLevelCollectibles,
  LevelData,
  LevelDifficulty,
  LevelTheme,
  SavedSkin,
  SkinConfig,
} from '../game/types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `id_${Date.now()}`;
}

export function sanitizeSkinPayload(skin: SkinConfig): SkinConfig {
  const hex = (v: string, d: string) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : d);
  return {
    archetype: skin.archetype,
    primaryColor: hex(skin.primaryColor, '#f59e0b'),
    secondaryColor: hex(skin.secondaryColor, '#1e293b'),
    visorColor: hex(skin.visorColor, '#38bdf8'),
    accentColor: hex(skin.accentColor, '#ef4444'),
    headgear: skin.headgear,
    trail: skin.trail,
    visorStyle: skin.visorStyle,
  };
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

export async function loadUserProfile(uid: string): Promise<{
  displayName: string;
  activeSkin: SkinConfig;
} | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      displayName: String(data.displayName || 'Runner'),
      activeSkin: sanitizeSkinPayload(data.activeSkin as SkinConfig),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(
  uid: string,
  displayName: string,
  activeSkin: SkinConfig
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await setDoc(doc(db, 'users', uid), {
      uid,
      displayName: displayName.trim().slice(0, 32) || 'Runner',
      activeSkin: sanitizeSkinPayload(activeSkin),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadSavedSkins(uid: string): Promise<SavedSkin[]> {
  const path = `users/${uid}/skins`;
  try {
    const q = query(
      collection(db, 'users', uid, 'skins'),
      where('ownerId', '==', uid),
      limit(24)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        name: String(data.name || 'Custom Skin'),
        archetype: data.archetype,
        primaryColor: data.primaryColor,
        secondaryColor: data.secondaryColor,
        visorColor: data.visorColor,
        accentColor: data.accentColor,
        headgear: data.headgear,
        trail: data.trail,
        visorStyle: data.visorStyle,
      } as SavedSkin;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCustomSkin(
  uid: string,
  name: string,
  skin: SkinConfig
): Promise<SavedSkin> {
  const skinId = `skin_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `users/${uid}/skins/${skinId}`;
  const cleanSkin = sanitizeSkinPayload(skin);
  const cleanName = name.trim().slice(0, 28) || 'Custom Skin';
  try {
    await setDoc(doc(db, 'users', uid, 'skins', skinId), {
      ownerId: uid,
      name: cleanName,
      ...cleanSkin,
      createdAt: serverTimestamp(),
    });
    return {
      id: skinId,
      ownerId: uid,
      name: cleanName,
      ...cleanSkin,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCustomSkin(uid: string, skinId: string): Promise<void> {
  const path = `users/${uid}/skins/${skinId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'skins', skinId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadCommunityLevels(maxItems = 30): Promise<LevelData[]> {
  const path = 'levels';
  try {
    const q = query(
      collection(db, 'levels'),
      where('isPublic', '==', true),
      orderBy('likesCount', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map(docToLevel);
  } catch (error) {
    // Fallback without orderBy in case composite index is still warming
    try {
      const q2 = query(collection(db, 'levels'), where('isPublic', '==', true), limit(maxItems));
      const snap2 = await getDocs(q2);
      return snap2.docs.map(docToLevel).sort((a, b) => (b.likesCount || 0) - (a.likesCount || 0));
    } catch (err2) {
      handleFirestoreError(err2, OperationType.LIST, path);
    }
  }
}

export async function loadMyCloudLevels(uid: string): Promise<LevelData[]> {
  const path = 'levels';
  try {
    const q = query(collection(db, 'levels'), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map(docToLevel);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadSharedLevelById(levelId: string): Promise<LevelData | null> {
  const id = sanitizeId(levelId);
  const path = `levels/${id}`;
  try {
    const snap = await getDoc(doc(db, 'levels', id));
    if (!snap.exists()) return null;
    return docToLevel(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

function docToLevel(snap: { id: string; data: () => Record<string, unknown> }): LevelData {
  const data = snap.data();
  const rows = Array.isArray(data.rows) ? data.rows.map(String) : [];
  const theme: LevelTheme =
    data.theme === 'canyon' || data.theme === 'frost' || data.theme === 'citadel'
      ? data.theme
      : 'highlands';
  const difficulty: LevelDifficulty =
    data.difficulty === 'easy' || data.difficulty === 'hard' ? data.difficulty : 'medium';
  return {
    id: snap.id,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    title: String(data.title || 'Community Course'),
    author: String(data.authorName || 'Builder'),
    description: String(data.description || ''),
    theme,
    difficulty,
    width: Number(data.width) || (rows[0]?.length ?? 64),
    height: Number(data.height) || rows.length,
    rows,
    gemCount: Number(data.gemCount) || 0,
    starCount: Number(data.starCount) || 0,
    isPublic: Boolean(data.isPublic),
    likesCount: Number(data.likesCount) || 0,
    playsCount: Number(data.playsCount) || 0,
    isBuiltIn: false,
  };
}

export async function publishLevel(
  uid: string,
  authorName: string,
  level: LevelData,
  description: string,
  isPublic = true
): Promise<LevelData> {
  const levelId =
    level.ownerId === uid && !level.id.startsWith('custom_') && !level.id.startsWith('shared_')
      ? sanitizeId(level.id)
      : `lvl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `levels/${levelId}`;

  const height = Math.max(8, Math.min(32, level.rows.length));
  const width = Math.max(16, Math.min(140, level.width));
  const rows = level.rows.slice(0, height).map((r) => r.padEnd(width, '.').slice(0, width));
  const { gemCount, starCount } = countLevelCollectibles(rows);
  const title = level.title.trim().slice(0, 48) || 'Untitled Course';
  const cleanAuthor = authorName.trim().slice(0, 32) || 'Builder';
  const cleanDesc = description.trim().slice(0, 140);

  try {
    const existingSnap = await getDoc(doc(db, 'levels', levelId)).catch(() => null);
    if (existingSnap && existingSnap.exists() && existingSnap.data().ownerId === uid) {
      await setDoc(
        doc(db, 'levels', levelId),
        {
          authorName: cleanAuthor,
          title,
          description: cleanDesc,
          theme: level.theme,
          difficulty: level.difficulty,
          width,
          height,
          rows,
          gemCount,
          starCount,
          isPublic,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      await setDoc(doc(db, 'levels', levelId), {
        ownerId: uid,
        authorName: cleanAuthor,
        title,
        description: cleanDesc,
        theme: level.theme,
        difficulty: level.difficulty,
        width,
        height,
        rows,
        gemCount,
        starCount,
        isPublic,
        likesCount: 0,
        playsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      ...level,
      id: levelId,
      ownerId: uid,
      author: cleanAuthor,
      title,
      description: cleanDesc,
      width,
      height,
      rows,
      gemCount,
      starCount,
      isPublic,
      isBuiltIn: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudLevel(levelId: string): Promise<void> {
  const path = `levels/${levelId}`;
  try {
    await deleteDoc(doc(db, 'levels', levelId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleLevelLike(uid: string, levelId: string): Promise<boolean> {
  const levelRef = doc(db, 'levels', levelId);
  const likeRef = doc(db, 'levels', levelId, 'likes', uid);
  try {
    const likeSnap = await getDoc(likeRef);
    const batch = writeBatch(db);
    if (likeSnap.exists()) {
      batch.delete(likeRef);
      batch.update(levelRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return false;
    } else {
      batch.set(likeRef, {
        userId: uid,
        createdAt: serverTimestamp(),
      });
      batch.update(levelRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `levels/${levelId}/likes/${uid}`);
  }
}

export async function savePersonalRecord(
  uid: string,
  levelId: string,
  timeMs: number,
  stars: number
): Promise<void> {
  const id = sanitizeId(levelId);
  const path = `users/${uid}/records/${id}`;
  const clampedMs = Math.max(100, Math.min(3600000, Math.round(timeMs)));
  const clampedStars = Math.max(0, Math.min(100, Math.floor(stars)));
  try {
    const ref = doc(db, 'users', uid, 'records', id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const prev = snap.data();
      const nextTime = Math.min(Number(prev.bestTimeMs) || clampedMs, clampedMs);
      const nextStars = Math.max(Number(prev.bestStars) || 0, clampedStars);
      if (nextTime === prev.bestTimeMs && nextStars === prev.bestStars) return;
      await setDoc(
        ref,
        {
          ownerId: uid,
          levelId: id,
          bestTimeMs: nextTime,
          bestStars: nextStars,
          updatedAt: serverTimestamp(),
        },
        { merge: false }
      );
    } else {
      await setDoc(ref, {
        ownerId: uid,
        levelId: id,
        bestTimeMs: clampedMs,
        bestStars: clampedStars,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadPersonalRecords(
  uid: string
): Promise<Record<string, { bestTimeMs: number; bestStars: number }>> {
  const path = `users/${uid}/records`;
  try {
    const q = query(
      collection(db, 'users', uid, 'records'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    const out: Record<string, { bestTimeMs: number; bestStars: number }> = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      out[d.id] = {
        bestTimeMs: Number(data.bestTimeMs) || 0,
        bestStars: Number(data.bestStars) || 0,
      };
    });
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
