// Cloudflare Pages Function — API của dashboard (/admin), dùng lại handler ở apps/dashboard/api/hymn.ts.
import handler from '../../../dashboard/api/hymn';
import { pagesHandler } from '../../../../cloudflare/pages-adapter.js';

export const onRequest = pagesHandler(handler);
