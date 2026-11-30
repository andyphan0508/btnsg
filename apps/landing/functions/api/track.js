// Cloudflare Pages Function — dùng lại nguyên handler Vercel ở api/track.js.
import handler from '../../api/track.js';
import { pagesHandler } from '../../../../cloudflare/pages-adapter.js';

export const onRequest = pagesHandler(handler);
