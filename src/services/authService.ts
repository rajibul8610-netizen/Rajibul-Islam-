import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { auth } from './firebase';

const DIRECT_USER_KEY = 'binista_direct_user_v1';

export interface DirectUserSession {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  photoURL?: string;
}

export function getStoredDirectUser(): DirectUserSession | null {
  try {
    const raw = localStorage.getItem(DIRECT_USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as DirectUserSession;
  } catch {
    return null;
  }
}

export function setStoredDirectUser(session: DirectUserSession): void {
  localStorage.setItem(DIRECT_USER_KEY, JSON.stringify(session));
}

export function clearStoredDirectUser(): void {
  localStorage.removeItem(DIRECT_USER_KEY);
}

export function signInDirectAsAdmin(): User {
  const session: DirectUserSession = {
    uid: 'admin_direct_rajibul',
    email: 'rajibul8610@gmail.com',
    displayName: 'Rajibul Islam (Admin)',
    emailVerified: true,
  };
  setStoredDirectUser(session);
  return session as unknown as User;
}

export function signInDirectAsGuest(): User {
  const session: DirectUserSession = {
    uid: `guest_${Math.random().toString(36).slice(2, 8)}`,
    email: 'guest@binista.ai',
    displayName: 'BINISTA User',
    emailVerified: true,
  };
  setStoredDirectUser(session);
  return session as unknown as User;
}

interface NativeGoogleSignInResult {
  idToken: string;
  email: string;
  displayName: string;
  photoUrl: string;
}

interface GoogleSignInBridgePlugin {
  signIn(): Promise<NativeGoogleSignInResult>;
  signOut(): Promise<void>;
}

const GoogleSignInBridge = registerPlugin<GoogleSignInBridgePlugin>('GoogleSignInBridge');

export async function signInWithGoogleAccount(): Promise<User> {
  clearStoredDirectUser();
  if (Capacitor.isNativePlatform()) {
    const nativeRes = await GoogleSignInBridge.signIn();
    if (!nativeRes?.idToken) {
      throw new Error('গুগল অ্যাকাউন্ট থেকে ID token পাওয়া যায়নি।');
    }
    const credential = GoogleAuthProvider.credential(nativeRes.idToken);
    const credResult = await signInWithCredential(auth, credential);
    return credResult.user;
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutGoogleAccount(): Promise<void> {
  clearStoredDirectUser();
  try {
    await signOut(auth);
  } catch {
    // Ignore firebase signout error
  }
  if (Capacitor.isNativePlatform()) {
    try {
      await GoogleSignInBridge.signOut();
    } catch {
      // Ignore native client sign-out error
    }
  }
}

export function subscribeToAuthState(callback: (user: User | null) => void): () => void {
  const direct = getStoredDirectUser();
  if (direct) {
    callback(direct as unknown as User);
  }
  return onAuthStateChanged(auth, (firebaseUser) => {
    if (firebaseUser) {
      clearStoredDirectUser();
      callback(firebaseUser);
    } else {
      const currentDirect = getStoredDirectUser();
      callback(currentDirect ? (currentDirect as unknown as User) : null);
    }
  });
}
