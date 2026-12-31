import { timingSafeEqual } from 'node:crypto';
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';

const maxBytes = 5 * 1024 * 1024;
const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };

function canUpload(request: Request) {
  const expected = Deno.env.get('PHOTO_UPLOAD_KEY');
  const supplied = request.headers.get('X-Photo-Key');
  if (!expected || expected.length < 32 || !supplied) return false;
  const encoder = new TextEncoder();
  const a = encoder.encode(expected);
  const b = encoder.encode(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

Deno.serve(async (request) => {
  const { method } = request;
  if (method !== 'GET' && method !== 'POST') {
    return new Response('Use GET or POST', { status: 405, headers });
  }
  if (method === 'POST' && !canUpload(request)) {
    return new Response('Upload key rejected', { status: 401, headers });
  }

  try {
    const key = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default
      || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!key) throw new Error('Missing server credentials');
    const client = createClient(Deno.env.get('SUPABASE_URL')!, key);
    const bucket = client.storage.from('portfolio-photos');

    if (method === 'GET') {
      const { data, error } = await bucket.list('', {
        limit: 20, sortBy: { column: 'created_at', order: 'desc' },
      });
      if (error) throw error;
      const urls = data
        .filter((file) => file.id && file.name.endsWith('.jpg'))
        .map((file) => bucket.getPublicUrl(file.name).data.publicUrl);
      return Response.json(urls, { headers });
    }

    // Shortcuts sends a raw JPEG with the File request body option.
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length > maxBytes) {
      return new Response('Resize the photo to under 5 MB', { status: 413, headers });
    }
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff
        || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) {
      return new Response('Send a JPEG using File as the request body', { status: 415, headers });
    }
    const { error } = await bucket.upload(crypto.randomUUID() + '.jpg', bytes, {
      contentType: 'image/jpeg', upsert: false,
    });
    if (error) throw error;
    return new Response('Photo uploaded', { status: 201, headers });
  } catch {
    return new Response('Photo storage unavailable', { status: 503, headers });
  }
});
