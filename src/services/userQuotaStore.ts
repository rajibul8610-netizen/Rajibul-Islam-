import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AdminPaymentRequest,
  AppMode,
  DailyUsageState,
  PaymentMethod,
  PaymentVerificationStatus,
  TopUpInvoiceRecord,
} from '../types/chat';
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

function parsePaymentMethod(val: unknown): PaymentMethod {
  return val === 'nagad' || val === 'rocket' ? val : 'bkash';
}

function parseVerificationStatus(val: unknown): PaymentVerificationStatus {
  if (val === 'approved' || val === 'rejected') return val;
  return 'pending';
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

function mapTopUpDoc(
  id: string,
  data: {
    trxId?: string;
    method?: string;
    packageId?: string;
    packageLabel?: string;
    amountBdt?: number;
    creditsAdded?: number;
    status?: string;
    adminNote?: string;
    createdAt?: Timestamp;
    updatedAt?: Timestamp;
  }
): TopUpInvoiceRecord {
  const createdAt =
    data.createdAt && typeof data.createdAt.toMillis === 'function'
      ? data.createdAt.toMillis()
      : Date.now();
  const updatedAt =
    data.updatedAt && typeof data.updatedAt.toMillis === 'function'
      ? data.updatedAt.toMillis()
      : createdAt;

  return {
    id,
    trxId: data.trxId || id,
    method: parsePaymentMethod(data.method),
    packageId: data.packageId || 'starter_50',
    packageLabel: data.packageLabel || 'Credit Pack',
    amountBdt: clampInt(data.amountBdt, 0, 100000),
    creditsAdded: clampInt(data.creditsAdded, 0, 10000),
    status: parseVerificationStatus(data.status),
    adminNote: typeof data.adminNote === 'string' ? data.adminNote : '',
    createdAt,
    updatedAt,
  };
}

export async function fetchUserTopUpHistory(uid: string): Promise<TopUpInvoiceRecord[]> {
  const topupsPath = `users/${uid}/topups`;
  try {
    const q = query(
      collection(db, 'users', uid, 'topups'),
      where('uid', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => mapTopUpDoc(d.id, d.data()));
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
  const userRef = doc(db, 'users', uid);
  const topupsQuery = query(
    collection(db, 'users', uid, 'topups'),
    where('uid', '==', uid),
    limit(25)
  );

  let latestAccount: {
    dateKey: string;
    chatUsed: number;
    agentUsed: number;
    credits: number;
  } = {
    dateKey: getTodayDateString(),
    chatUsed: 0,
    agentUsed: 0,
    credits: 0,
  };
  let latestHistory: TopUpInvoiceRecord[] = [];

  const emitCombined = () => {
    const today = getTodayDateString();
    const isSameDay = latestAccount.dateKey === today;
    onUsageUpdate({
      date: today,
      chatUsed: isSameDay ? clampInt(latestAccount.chatUsed, 0, 10000) : 0,
      agentUsed: isSameDay ? clampInt(latestAccount.agentUsed, 0, 10000) : 0,
      credits: clampInt(latestAccount.credits, 0, 1000000),
      bKashHistory: latestHistory,
    });
  };

  const unsubUser = onSnapshot(
    userRef,
    (snap) => {
      const today = getTodayDateString();
      if (!snap.exists()) {
        latestAccount = { dateKey: today, chatUsed: 0, agentUsed: 0, credits: 0 };
      } else {
        const data = snap.data() as Partial<FirestoreUserQuotaDoc>;
        latestAccount = {
          dateKey: data.dateKey || today,
          chatUsed: clampInt(data.chatUsed, 0, 10000),
          agentUsed: clampInt(data.agentUsed, 0, 10000),
          credits: clampInt(data.credits, 0, 1000000),
        };
      }
      emitCombined();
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

  const unsubTopups = onSnapshot(
    topupsQuery,
    (snap) => {
      const rows = snap.docs.map((d) => mapTopUpDoc(d.id, d.data()));
      rows.sort((a, b) => b.createdAt - a.createdAt);
      latestHistory = rows;
      emitCombined();
    },
    () => {
      // Non-fatal if subcollection snapshot fails transiently
    }
  );

  return () => {
    unsubUser();
    unsubTopups();
  };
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

/**
 * Submits a payment TrxID in "Pending Verification" state ONLY.
 * Wallet balance is NEVER credited here — credits are added only when Admin approves.
 */
export async function submitTopUpRequestInFirestore(
  user: User,
  pkg: TopUpPackage,
  method: PaymentMethod,
  rawTrxId: string
): Promise<void> {
  const cleanTrx = rawTrxId.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{6,32}$/.test(cleanTrx)) {
    throw new Error('সঠিক Transaction ID (কমপক্ষে ৬ অক্ষর, শুধু ইংরেজি অক্ষর/সংখ্যা) লিখুন।');
  }

  const topupPath = `users/${user.uid}/topups/${cleanTrx}`;
  const topupRef = doc(db, 'users', user.uid, 'topups', cleanTrx);
  const globalReqRef = doc(db, 'paymentRequests', cleanTrx);

  try {
    const existingTopup = await getDoc(topupRef);
    if (existingTopup.exists()) {
      throw new Error('এই TrxID ইতিমধ্যেই আপনার অ্যাকাউন্টে জমা দেওয়া হয়েছে।');
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('ইতিমধ্যেই')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, topupPath);
  }

  const safeEmail = clampString(user.email, 254);
  const safeName = clampString(user.displayName || safeEmail.split('@')[0] || 'User', 120);

  try {
    const batch = writeBatch(db);
    batch.set(topupRef, {
      uid: user.uid,
      trxId: cleanTrx,
      method,
      packageId: clampString(pkg.id, 32),
      packageLabel: clampString(pkg.label, 64) || 'Credit Pack',
      amountBdt: clampInt(pkg.amountBdt, 1, 100000),
      creditsAdded: clampInt(pkg.credits, 1, 10000),
      status: 'pending',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(globalReqRef, {
      uid: user.uid,
      userEmail: safeEmail,
      userName: safeName,
      trxId: cleanTrx,
      method,
      packageId: clampString(pkg.id, 32),
      packageLabel: clampString(pkg.label, 64) || 'Credit Pack',
      amountBdt: clampInt(pkg.amountBdt, 1, 100000),
      creditsAdded: clampInt(pkg.credits, 1, 10000),
      status: 'pending',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (msg.includes('already') || msg.includes('permission')) {
      throw new Error('এই Transaction ID (TrxID) ইতিমধ্যেই ব্যবহৃত হয়েছে। ডুপ্লিকেট TrxID গ্রহণযোগ্য নয়।');
    }
    handleFirestoreError(error, OperationType.WRITE, topupPath);
  }
}

export function subscribeAdminPaymentRequests(
  onUpdate: (items: AdminPaymentRequest[]) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(collection(db, 'paymentRequests'), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const rows: AdminPaymentRequest[] = snap.docs.map((d) => {
        const data = d.data() as {
          uid?: string;
          userEmail?: string;
          userName?: string;
          trxId?: string;
          method?: string;
          packageId?: string;
          packageLabel?: string;
          amountBdt?: number;
          creditsAdded?: number;
          status?: string;
          adminNote?: string;
          createdAt?: Timestamp;
          updatedAt?: Timestamp;
        };
        const base = mapTopUpDoc(d.id, data);
        return {
          ...base,
          uid: data.uid || '',
          userEmail: data.userEmail || '',
          userName: data.userName || data.userEmail || 'User',
        };
      });
      rows.sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (a.status !== 'pending' && b.status === 'pending') return 1;
        return b.createdAt - a.createdAt;
      });
      onUpdate(rows);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error('Failed to load payment queue'));
      }
    }
  );
}

export async function approvePaymentRequestInFirestore(
  reqItem: AdminPaymentRequest,
  adminNote = ''
): Promise<void> {
  const globalRef = doc(db, 'paymentRequests', reqItem.trxId);
  const topupRef = doc(db, 'users', reqItem.uid, 'topups', reqItem.trxId);
  const userRef = doc(db, 'users', reqItem.uid);
  const cleanNote = clampString(adminNote, 240);

  await runTransaction(db, async (tx) => {
    const reqSnap = await tx.get(globalRef);
    if (!reqSnap.exists()) {
      throw new Error('Payment request does not exist.');
    }
    const reqData = reqSnap.data() as { status?: string; creditsAdded?: number };
    if (reqData.status !== 'pending') {
      throw new Error(`Payment already processed (${reqData.status}).`);
    }

    const userSnap = await tx.get(userRef);
    if (!userSnap.exists()) {
      throw new Error('Target user account not found.');
    }
    const currentCredits = clampInt((userSnap.data() as { credits?: number }).credits, 0, 1000000);
    const addCredits = clampInt(reqData.creditsAdded ?? reqItem.creditsAdded, 1, 10000);
    const nextCredits = clampInt(currentCredits + addCredits, 0, 1000000);

    tx.update(userRef, {
      credits: nextCredits,
      updatedAt: serverTimestamp(),
    });
    tx.update(globalRef, {
      status: 'approved',
      adminNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
    tx.update(topupRef, {
      status: 'approved',
      adminNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function rejectPaymentRequestInFirestore(
  reqItem: AdminPaymentRequest,
  adminNote = 'Transaction ID unmatched or invalid.'
): Promise<void> {
  const globalRef = doc(db, 'paymentRequests', reqItem.trxId);
  const topupRef = doc(db, 'users', reqItem.uid, 'topups', reqItem.trxId);
  const cleanNote = clampString(adminNote || 'Transaction ID unmatched or invalid.', 240);

  const batch = writeBatch(db);
  batch.update(globalRef, {
    status: 'rejected',
    adminNote: cleanNote,
    updatedAt: serverTimestamp(),
  });
  batch.update(topupRef, {
    status: 'rejected',
    adminNote: cleanNote,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}
