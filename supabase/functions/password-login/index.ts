const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};

function normalizeIdentifier(value: string) {
  const text = value.trim().toLowerCase();
  if (text.includes('@')) return /^[^\s@]+@[^\s@]+$/.test(text) ? text : '';
  const phone = text.replace(/[\s-]+/g, '');
  if (/^0\d{9,10}$/.test(phone)) return `+84${phone.slice(1)}`;
  return /^\+84\d{9,10}$/.test(phone) ? phone : '';
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  const failed = () => Response.json({ error: 'INVALID_LOGIN' }, { status: 401, headers });
  if (request.method !== 'POST') return new Response(null, { status: 405, headers });
  try {
    const body = await request.json();
    if (typeof body.identifier !== 'string' || body.identifier.length > 254 ||
        typeof body.password !== 'string' || !body.password || body.password.length > 1024) return failed();
    const identifier = normalizeIdentifier(body.identifier);
    const url = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    if (!identifier || !url || !serviceKey || !anonKey) return failed();

    const resolution = await fetch(`${url}/rest/v1/rpc/prepare_password_login`, {
      method: 'POST',
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_identifier: identifier }),
    });
    const email = resolution.ok ? await resolution.json() : null;
    if (typeof email !== 'string') return failed();
    const login = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST', headers: { apikey: anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: body.password }),
    });
    if (!login.ok) return failed();
    const { access_token, refresh_token } = await login.json();
    if (typeof access_token !== 'string' || typeof refresh_token !== 'string') return failed();
    return Response.json({ access_token, refresh_token }, { headers });
  } catch {
    return failed();
  }
});
