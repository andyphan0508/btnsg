// Cloudflare Pages Function — dùng lại nguyên handler Vercel ở api/contact.js.
import handler from '../../api/contact.js';
import { pagesHandler } from '../../../../cloudflare/pages-adapter.js';

export const onRequest = pagesHandler(handler);
