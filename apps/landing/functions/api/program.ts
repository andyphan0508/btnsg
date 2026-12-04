// Cloudflare Pages Function — API của dashboard (/admin), dùng lại handler ở apps/dashboard/api/program.ts.
import handler from '../../../dashboard/api/program';
import { pagesHandler } from '../../../../cloudflare/pages-adapter.js';

export const onRequest = pagesHandler(handler);
