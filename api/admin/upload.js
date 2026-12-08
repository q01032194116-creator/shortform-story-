import { handleUpload } from '@vercel/blob/client';
import { isAdmin, body } from '../_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  try {
    const json = await handleUpload({
      body: body(req),
      request: { headers: new Headers(Object.entries(req.headers).map(([k, v]) => [k, Array.isArray(v) ? v.join(", ") : String(v)])) },
      onBeforeGenerateToken: async (pathname) => {
        if (!isAdmin(req)) throw new Error('로그인이 필요합니다.');
        if (!pathname.startsWith('portfolio/')) throw new Error('잘못된 경로');
        return {
          allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime'],
          maximumSizeInBytes: 200 * 1024 * 1024,
          addRandomSuffix: true,
          cacheControlMaxAge: 31536000
        };
      },
      onUploadCompleted: async () => {}
    });
    res.status(200).json(json);
  } catch (e) {
    res.status(400).json({ error: e.message || String(e) });
  }
}
