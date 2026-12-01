// Cloudflare Pages Function — dùng lại nguyên handler ở api/devotion-import.js (Worker btnsg-images gọi mỗi 6 giờ).
import handler from '../../api/devotion-import.js';
import { pagesHandler } from '../../../../cloudflare/pages-adapter.js';

export const onRequest = pagesHandler(handler);
