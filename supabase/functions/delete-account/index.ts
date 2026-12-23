// Edge Function: deletes the signed-in user's account (GDPR).
// 1. checks who is calling (from their login token)
// 2. ends "Sign in with Apple" for the app (only when the Apple key is set, see below)
// 3. deletes all their photos from Storage
// 4. deletes the auth user -> the database removes all their rows (ON DELETE CASCADE)
//
// The service role key is only available here on the server, never in the app.
// Secrets for step 2: APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (content of the .p8 file).
// Without them everything else is still deleted.
// Deploy: npx supabase functions deploy delete-account
import { createClient } from 'npm:@supabase/supabase-js@2';
import { importPKCS8, SignJWT } from 'npm:jose@5';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const APPLE_CLIENT = 'at.tagesquest.app';

// Swaps the one-time code from the phone for a token and hands that back to Apple.
// Never stops the deletion: someone who wants to go must be able to go.
async function revokeApple(code: string) {
  const [team, kid, key] = ['APPLE_TEAM_ID', 'APPLE_KEY_ID', 'APPLE_PRIVATE_KEY'].map((name) => Deno.env.get(name));
  if (!team || !kid || !key) return;
  try {
    const secret = await new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid })
      .setIssuer(team).setSubject(APPLE_CLIENT).setAudience('https://appleid.apple.com')
      .setIssuedAt().setExpirationTime('5m')
      .sign(await importPKCS8(key.replace(/\\n/g, '\n'), 'ES256'));
    const call = (path: string, values: Record<string, string>) => fetch(`https://appleid.apple.com/auth/${path}`, {
      method: 'POST',
      body: new URLSearchParams({ client_id: APPLE_CLIENT, client_secret: secret, ...values }),
      signal: AbortSignal.timeout(8000),
    });
    const answer = await call('token', { grant_type: 'authorization_code', code });
    const token = answer.ok ? (await answer.json()).refresh_token : null;
    const done = token ? await call('revoke', { token, token_type_hint: 'refresh_token' }) : null;
    if (!done?.ok) console.error('Apple sign-in was not revoked', answer.status, done?.status);
  } catch (e) {
    console.error('Apple sign-in was not revoked', e instanceof Error ? e.message : 'unknown');
  }
}

const BUCKETS = ['proofs', 'avatars', 'stories'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);

  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'NOT_AUTHENTICATED' }, 401);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { data: userData, error: userError } = await admin.auth.getUser(token);
  if (userError || !userData.user) return json({ error: 'NOT_AUTHENTICATED' }, 401);
  const userId = userData.user.id;

  const { appleCode } = await req.json().catch(() => ({}));
  if (typeof appleCode === 'string' && appleCode) await revokeApple(appleCode);

  // Delete all files in <bucket>/<userId>/ (in pages of 100).
  for (const bucket of BUCKETS) {
    while (true) {
      const { data: files, error } = await admin.storage.from(bucket).list(userId, { limit: 100 });
      if (error) return json({ error: 'STORAGE_LIST_FAILED' }, 500);
      if (!files || files.length === 0) break;
      const paths = files.map((f) => `${userId}/${f.name}`);
      const { error: removeError } = await admin.storage.from(bucket).remove(paths);
      if (removeError) return json({ error: 'STORAGE_DELETE_FAILED' }, 500);
    }
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) return json({ error: 'DELETE_FAILED' }, 500);

  return json({ ok: true });
});
