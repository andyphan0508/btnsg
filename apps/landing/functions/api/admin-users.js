// Cloudflare Pages Function — dùng lại handler ở api/admin-users.js.
import handler from '../../api/admin-users.js';
import { pagesHandler } from '../../../../cloudflare/pages-adapter.js';

export const onRequest = pagesHandler(handler);
