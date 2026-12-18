import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AppMode, DailyUsageState } from '../types/chat';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getTodayDateString, TopUpPackage } from './usageLimits';

interface FirestoreUserQuotaDoc {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  dateKey: string;
  chatUsed: number;
  agentUsed: number;
  credits: number;
}

function clampString(value: string | null | undefined, maxLength: number): string {
  return (value ?? '').trim().slice(0, maxLength);
}

function clampInt(value: unknown, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : min;
  return Math.max(min, Math.min(max, n));
}

export async function ensureUserAccountDoc(user: User): Promise<void> {
  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const today = getTodayDateString();
  const safeEmail = clampString(user.email, 254);
  const safeName = clampString(user.displayName || safeEmail.split('@')[0] || 'User', 120);
  const safePhoto = clampString(user.photoURL, 500);

  if (!safeEmail) {
    throw new Error('Verified Google email address is required.');
  }

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: safeEmail,
        displayName: safeName,
        photoURL: safePhoto,
        dateKey: today,
        chatUsed: 0,
        agentUsed: 0,
        credits: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const existing = snap.data() as Partial<FirestoreUserQuotaDoc>;
    const needsDailyReset = existing.dateKey !== today;
    const needsProfileSync =
      existing.displayName !== safeName || existing.photoURL !== safePhoto;

    if (needsDailyReset || needsProfileSync) {
      await updateDoc(ref, {
        displayName: safeName,
        photoURL: safePhoto,
        dateKey: today,
        chatUsed: needsDailyReset ? 0 : clampInt(existing.chatUsed, 0, 10000),
        agentUsed: needsDailyReset ? 0 : clampInt(existing.agentUsed, 0, 10000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function fetchUserTopUpHistory(
  uid: string
): Promise<DailyUsageState['bKashHistory']> {
  const topupsPath = `users/${uid}/topups`;
  try {
    const q = query(
      collection(db, 'users', uid, 'topups'),
      where('uid', '==', uid),
      limit(15)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data() as {
        trxId?: string;
        amountBdt?: number;
        creditsAdded?: number;
        createdAt?: Timestamp;
      };
      const createdAtMs =
        data.createdAt && typeof data.createdAt.toMillis === 'function'
          ? data.createdAt.toMillis()
          : Date.now();
      return {
        id: d.id,
        trxId: data.trxId || d.id,
        amountBdt: clampInt(data.amountBdt, 0, 100000),
        creditsAdded: clampInt(data.creditsAdded, 0, 10000),
        createdAt: createdAtMs,
      };
    });
    rows.sort((a, b) => b.createdAt - a.createdAt);
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, topupsPath);
  }
}

export function subscribeUserQuota(
  uid: string,
  onUsageUpdate: (usage: DailyUsageState) => void,
  onError?: (err: Error) => void
): () => void {
  const userPath = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  return onSnapshot(
    ref,
    (snap) => {
      const today = getTodayDateString();
      if (!snap.exists()) {
        onUsageUpdate({
          date: today,
          chatUsed: 0,
          agentUsed: 0,
          credits: 0,
          bKashHistory: [],
        });
        return;
      }

      const data = snap.data() as Partial<FirestoreUserQuotaDoc>;
      const isSameDay = data.dateKey === today;
      void fetchUserTopUpHistory(uid)
        .then((history) => {
          onUsageUpdate({
            date: today,
            chatUsed: isSameDay ? clampInt(data.chatUsed, 0, 10000) : 0,
            agentUsed: isSameDay ? clampInt(data.agentUsed, 0, 10000) : 0,
            credits: clampInt(data.credits, 0, 1000000),
            bKashHistory: history,
          });
        })
        .catch(() => {
          onUsageUpdate({
            date: today,
            chatUsed: isSameDay ? clampInt(data.chatUsed, 0, 10000) : 0,
            agentUsed: isSameDay ? clampInt(data.agentUsed, 0, 10000) : 0,
            credits: clampInt(data.credits, 0, 1000000),
            bKashHistory: [],
          });
        });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, userPath);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function consumeModeQuotaInFirestore(
  user: User,
  currentUsage: DailyUsageState,
  mode: AppMode,
  limits: { chatFreeLimit: number; agentFreeLimit: number }
): Promise<DailyUsageState> {
  const today = getTodayDateString();
  const baseChat = currentUsage.date === today ? currentUsage.chatUsed : 0;
  const baseAgent = currentUsage.date === today ? currentUsage.agentUsed : 0;
  let nextChat = baseChat;
  let nextAgent = baseAgent;
  let nextCredits = currentUsage.credits;

  if (mode === 'chat') {
    if (nextChat < limits.chatFreeLimit) {
      nextChat += 1;
    } else if (nextCredits > 0) {
      nextCredits -= 1;
      nextChat += 1;
    }
  } else {
    if (nextAgent < limits.agentFreeLimit) {
      nextAgent += 1;
    } else if (nextCredits > 0) {
      nextCredits -= 1;
      nextAgent += 1;
    }
  }

  nextChat = clampInt(nextChat, 0, 10000);
  nextAgent = clampInt(nextAgent, 0, 10000);
  nextCredits = clampInt(nextCredits, 0, 1000000);

  const userPath = `users/${user.uid}`;
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      dateKey: today,
      chatUsed: nextChat,
      agentUsed: nextAgent,
      credits: nextCredits,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  return {
    date: today,
    chatUsed: nextChat,
    agentUsed: nextAgent,
    credits: nextCredits,
    bKashHistory: currentUsage.bKashHistory,
  };
}

export async function redeemTopUpInFirestore(
  user: User,
  currentCredits: number,
  pkg: TopUpPackage,
  rawTrxId: string
): Promise<number> {
  const cleanTrx = rawTrxId.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{6,32}$/.test(cleanTrx)) {
    throw new Error('সঠিক bKash Transaction ID (কমপক্ষে ৬ অক্ষর, শুধু ইংরেজি অক্ষর/সংখ্যা) লিখুন।');
  }

  const topupPath = `users/${user.uid}/topups/${cleanTrx}`;
  const topupRef = doc(db, 'users', user.uid, 'topups', cleanTrx);
  const userRef = doc(db, 'users', user.uid);

  try {
    const existingTopup = await getDoc(topupRef);
    if (existingTopup.exists()) {
      throw new Error('এই TrxID ইতিমধ্যেই আপনার অ্যাকাউন্টে ব্যবহার করা হয়েছে।');
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('ইতিমধ্যেই')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, topupPath);
  }

  const nextCredits = clampInt(currentCredits + pkg.credits, 0, 1000000);

  try {
    const batch = writeBatch(db);
    batch.update(userRef, {
      credits: nextCredits,
      updatedAt: serverTimestamp(),
    });
    batch.set(topupRef, {
      uid: user.uid,
      trxId: cleanTrx,
      packageId: clampString(pkg.id, 32),
      amountBdt: clampInt(pkg.amountBdt, 1, 100000),
      creditsAdded: clampInt(pkg.credits, 1, 10000),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return nextCredits;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, topupPath);
  }
}
