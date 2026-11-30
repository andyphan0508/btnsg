// Chạy: cd apps/dashboard && npx tsx src/layout/nav.check.ts
import assert from 'node:assert/strict';
import { findNavItem, isNavActive, MOBILE_TABS, navGroups, pageTitle } from './nav';

const item = (to: string) => navGroups(true).flatMap((g) => g.items).find((i) => i.to === to)!;

// Mỗi màn hình một tên: tiêu đề Topbar bắt đầu bằng tên mục menu.
for (const g of navGroups(true)) for (const i of g.items) assert.ok(pageTitle(i.to).startsWith(i.label), i.to);
assert.equal(pageTitle('/trang-hoat-dong/tham-vieng'), 'Sinh hoạt · Trang riêng từng hoạt động');
assert.equal(pageTitle('/chuong-trinh/moi'), 'Chương trình tuần · Soạn mới');
assert.equal(pageTitle('/chuong-trinh/abc'), 'Chương trình tuần · Sửa');
assert.equal(pageTitle('/website'), 'Toàn bộ nội dung web');
assert.equal(pageTitle('/website/theme'), 'Toàn bộ nội dung web');
assert.equal(pageTitle('/website/home', true), 'Toàn bộ nội dung web');

// Trang riêng hoạt động và Dung lượng sáng đúng mục cha.
assert.ok(isNavActive(item('/trinh-dieu-chinh/sinh-hoat'), '/trang-hoat-dong/abc'));
assert.ok(isNavActive(item('/truy-cap'), '/tong-quan'));
assert.ok(!isNavActive(item('/website/home'), '/website'));
assert.equal(findNavItem('/website/theme'), undefined);

// Không trùng đường dẫn trong menu; thanh điện thoại đủ 4 tab.
const paths = navGroups(true).flatMap((g) => g.items.map((i) => i.to));
assert.equal(new Set(paths).size, paths.length);
assert.equal(MOBILE_TABS.length, 4);
assert.ok(MOBILE_TABS.every(Boolean));
console.log('nav.check: OK');
