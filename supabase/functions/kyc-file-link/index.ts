import { withSupabase } from 'npm:@supabase/server@1';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

const expiresIn = 60;
const responseHeaders = { ...corsHeaders, 'Cache-Control': 'no-store' };

const fetchLink = withSupabase({ auth: 'user' }, async (request, { supabase, supabaseAdmin }) => {
  if (request.method !== 'POST') {
    return Response.json({ error: 'METHOD_NOT_ALLOWED' }, {
      status: 405,
      headers: { ...responseHeaders, Allow: 'POST' },
    });
  }

  const input: unknown = await request.json().catch(() => null);
  const fileId = input && typeof input === 'object' && 'fileId' in input ? input.fileId : null;
  if (typeof fileId !== 'string' || !/^[1-9][0-9]{0,18}$/.test(fileId) || BigInt(fileId) > 9223372036854775807n) {
    return Response.json({ error: 'INVALID_FILE_ID' }, { status: 400, headers: responseHeaders });
  }

  const { data: path, error: accessError } = await supabase.rpc('authorize_kyc_file_link', { p_file_id: fileId });
  if (accessError) {
    return Response.json({ error: 'KYC_ACCESS_UNAVAILABLE' }, { status: 502, headers: responseHeaders });
  }
  if (typeof path !== 'string' || !path) {
    return Response.json({ error: 'KYC_FILE_UNAVAILABLE' }, { status: 404, headers: responseHeaders });
  }

  const { data, error } = await supabaseAdmin.storage.from('kyc-documents').createSignedUrl(path, expiresIn);
  if (error || !data?.signedUrl) {
    return Response.json({ error: 'KYC_LINK_UNAVAILABLE' }, { status: 502, headers: responseHeaders });
  }
  // Local Edge Functions can receive a URL with the internal gateway hostname.
  // The browser resolves the signed path against its configured Supabase origin.
  const signed = new URL(data.signedUrl);
  return Response.json({ url: signed.pathname + signed.search, expiresIn }, { headers: responseHeaders });
});

export default {
  fetch(request: Request) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: responseHeaders });
    return fetchLink(request);
  },
};
