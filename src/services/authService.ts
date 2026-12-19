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
  if (Capacitor.isNativePlatform()) {
    try {
      const nativeRes = await GoogleSignInBridge.signIn();
      if (nativeRes?.idToken) {
        const credential = GoogleAuthProvider.credential(nativeRes.idToken);
        const credResult = await signInWithCredential(auth, credential);
        return credResult.user;
      }
    } catch (nativeErr) {
      const msg = nativeErr instanceof Error ? nativeErr.message : String(nativeErr);
      if (msg.includes('CODE_10_CONFIG') || msg.includes('10:') || msg.includes('DEVELOPER_ERROR')) {
        throw nativeErr;
      }
    }
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutGoogleAccount(): Promise<void> {
  await signOut(auth);
  if (Capacitor.isNativePlatform()) {
    try {
      await GoogleSignInBridge.signOut();
    } catch {
      // Ignore native client sign-out error
    }
  }
}

export function subscribeToAuthState(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}
