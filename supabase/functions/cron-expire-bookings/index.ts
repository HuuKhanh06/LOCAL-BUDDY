import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') {
    return Response.json({ error: 'METHOD_NOT_ALLOWED' }, { status: 405, headers: { Allow: 'POST' } });
  }

  const cronSecret = Deno.env.get('LOCALBUDDY_CRON_SECRET');
  const projectUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!cronSecret || !projectUrl || !serviceRoleKey) {
    return Response.json({ error: 'CRON_UNAVAILABLE' }, { status: 503 });
  }
  if (request.headers.get('x-localbuddy-cron-secret') !== cronSecret) {
    return Response.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const supabase = createClient(projectUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    const { data, error } = await supabase.rpc('process_timeouts');
    if (error) return Response.json({ error: 'TIMEOUT_PROCESSING_FAILED' }, { status: 502 });
    return Response.json({ ok: true, updated: data });
  } catch {
    return Response.json({ error: 'TIMEOUT_PROCESSING_FAILED' }, { status: 502 });
  }
});
