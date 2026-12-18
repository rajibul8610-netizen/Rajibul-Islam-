import { User } from 'firebase/auth';

export const ADMIN_EMAIL = 'rajibul8610@gmail.com';

export function isAdminAccount(user: User | null | undefined): boolean {
  if (!user?.email) return false;
  return user.email.trim().toLowerCase() === ADMIN_EMAIL && user.emailVerified !== false;
}
