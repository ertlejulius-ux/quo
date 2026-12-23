import * as AppleAuthentication from 'expo-apple-authentication';
import { makeRedirectUri } from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { unregisterForPush } from './push';
import { queryClient } from './queryClient';
import { supabase } from './supabase';

// Closes the login browser window correctly after Google login.
WebBrowser.maybeCompleteAuthSession();

// ---------- Sign in with Apple (iOS only) ----------

export async function isAppleSignInAvailable() {
  return Platform.OS === 'ios' && (await AppleAuthentication.isAvailableAsync());
}

// Returns false if the user cancelled.
export async function signInWithApple(): Promise<boolean> {
  // A "nonce" protects against replaying an old login token.
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
    if (!credential.identityToken) throw new Error('No identity token from Apple');
    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: credential.identityToken,
      nonce: rawNonce,
    });
    if (error) throw error;
    return true;
  } catch (e) {
    if (e && typeof e === 'object' && 'code' in e && e.code === 'ERR_REQUEST_CANCELED') return false;
    throw e;
  }
}

// Before deleting an account: a fresh code, with which the server can end "Sign in with Apple"
// as well. Undefined when it does not apply or Apple does not answer; deleting still works then.
export async function usesApple() {
  const { data } = await supabase.auth.getSession();
  const providers = (data.session?.user.app_metadata.providers ?? []) as string[];
  return providers.includes('apple') && (await isAppleSignInAvailable());
}

export async function getAppleCode(): Promise<string | 'cancelled' | undefined> {
  if (!(await usesApple())) return undefined;
  try {
    return (await AppleAuthentication.signInAsync()).authorizationCode ?? undefined;
  } catch (e) {
    if (e && typeof e === 'object' && 'code' in e && e.code === 'ERR_REQUEST_CANCELED') return 'cancelled';
    return undefined;
  }
}

// ---------- Google (via browser, works in Expo Go) ----------

// Returns false if the user closed the browser.
export async function signInWithGoogle(): Promise<boolean> {
  // In Expo Go this is exp://..., in the real app tagesquest://auth/callback
  const redirectTo = makeRedirectUri({ scheme: 'tagesquest', path: 'auth/callback' });
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return false;

  const url = new URL(result.url);
  const code = url.searchParams.get('code');
  const oauthError = url.searchParams.get('error_description');
  if (oauthError) throw new Error(oauthError);
  if (!code) throw new Error('No login code received');

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) throw exchangeError;
  return true;
}

// ---------- E-mail with one-time code ----------

// The code asked for last. Coming back from the code page leads there again instead of asking
// for a new one, which the server would turn down for a minute. Used up once it has worked.
export const lastCode = { target: '', at: 0 };

export async function sendEmailCode(email: string) {
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: { shouldCreateUser: true },
  });
  if (error) throw error;
}

export async function verifyEmailCode(email: string, code: string) {
  const { error } = await supabase.auth.verifyOtp({
    email: email.trim().toLowerCase(),
    token: code.trim(),
    type: 'email',
  });
  if (error) throw error;
  lastCode.at = 0;
}

// ---------- Phone number with SMS code (behind feature flag) ----------

export async function sendSmsCode(phone: string) {
  const { error } = await supabase.auth.signInWithOtp({ phone: normalizePhone(phone) });
  if (error) throw error;
}

export async function verifySmsCode(phone: string, code: string) {
  const { error } = await supabase.auth.verifyOtp({
    phone: normalizePhone(phone),
    token: code.trim(),
    type: 'sms',
  });
  if (error) throw error;
  lastCode.at = 0;
}

export function normalizePhone(phone: string) {
  return phone.replace(/[\s()/-]/g, '');
}

export function isValidPhone(phone: string) {
  return /^\+[1-9]\d{6,14}$/.test(normalizePhone(phone));
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

// ---------- Sign out ----------

export async function signOut() {
  await unregisterForPush();
  await supabase.auth.signOut({ scope: 'local' }); // this phone only, also without internet
  queryClient.clear(); // forget all cached data of this user
}
