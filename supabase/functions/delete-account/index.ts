// Edge Function: deletes the signed-in user's account (GDPR).
// 1. checks who is calling (from their login token)
// 2. deletes all their photos from Storage
// 3. deletes the auth user -> the database removes all their rows (ON DELETE CASCADE)
//
// The service role key is only available here on the server, never in the app.
// Deploy: npx supabase functions deploy delete-account
import { createClient } from 'npm:@supabase/supabase-js@2';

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
