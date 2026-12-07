// Chạy: cd apps/dashboard && npx tsx src/layout/nav.check.ts
import assert from 'node:assert/strict';
import { PROFILE_ROLES } from '@btnsg/shared';
import { canOpen, findNavItem, homeFor, isNavActive, mobileTabs, navGroups, pageGroup, pageTitle } from './nav';

const item = (to: string) => navGroups('admin').flatMap((g) => g.items).find((i) => i.to === to)!;
const labels = (role: Parameters<typeof navGroups>[0]) => navGroups(role).flatMap((g) => g.items.map((i) => i.to));

// Mỗi màn hình một tên: tiêu đề Topbar bắt đầu bằng tên mục menu.
for (const g of navGroups('admin')) for (const i of g.items) assert.ok(pageTitle(i.to).startsWith(i.label), i.to);
assert.equal(pageTitle('/trang-hoat-dong/tham-vieng'), 'Sinh hoạt · Trang riêng từng hoạt động');
assert.equal(pageTitle('/chuong-trinh/moi'), 'Chương trình tuần · Soạn mới');
assert.equal(pageTitle('/chuong-trinh/abc'), 'Chương trình tuần · Sửa');
assert.equal(pageTitle('/website'), 'Toàn bộ nội dung web');
assert.equal(pageTitle('/website/theme'), 'Toàn bộ nội dung web');
assert.equal(pageTitle('/website/home', true), 'Toàn bộ nội dung web');
assert.equal(pageTitle('/do-kinh-thanh/ket-qua'), 'Kết quả');

// Trang riêng hoạt động và Dung lượng sáng đúng mục cha; mục con Đố KT không làm sáng "Bộ đề".
assert.ok(isNavActive(item('/trinh-dieu-chinh/sinh-hoat'), '/trang-hoat-dong/abc'));
assert.ok(isNavActive(item('/truy-cap'), '/tong-quan'));
assert.ok(!isNavActive(item('/website/home'), '/website'));
assert.ok(!isNavActive(item('/do-kinh-thanh'), '/do-kinh-thanh/ket-qua'));
assert.ok(isNavActive(item('/do-kinh-thanh/ket-qua'), '/do-kinh-thanh/ket-qua'));
assert.equal(findNavItem('/website/theme'), undefined);

// Không trùng đường dẫn trong menu.
const paths = labels('admin');
assert.equal(new Set(paths).size, paths.length);

// Phân quyền theo ban.
assert.deepEqual(labels('linhvu'), ['/dang-bai', '/tinh-nguyen-bai', '/duyet']);
assert.deepEqual(labels('truyenthong'), ['/dang-bai', '/tinh-nguyen-bai', '/khoanh-khac', '/video', '/duyet']);
assert.deepEqual(labels('quiz'), ['/do-kinh-thanh', '/do-kinh-thanh/ket-qua', '/do-kinh-thanh/giao-dien']);
assert.ok(!labels('bdh').includes('/tai-khoan') && labels('bdh').includes('/do-kinh-thanh') && labels('bdh').includes('/duyet'));
assert.ok(labels('admin').includes('/tai-khoan') && labels('admin').includes('/duyet'));
assert.equal(homeFor('linhvu'), '/dang-bai');
assert.equal(homeFor('truyenthong'), '/dang-bai');
assert.equal(homeFor('quiz'), '/do-kinh-thanh');
for (const role of PROFILE_ROLES) {
  assert.ok(canOpen(role, homeFor(role)), `${role} mở được trang đầu`);
  const tabs = mobileTabs(role);
  assert.ok(tabs.length >= 1 && tabs.length <= 4 && tabs.every(Boolean), `${role}: tab điện thoại`);
}
// Vào thẳng bằng URL.
assert.ok(canOpen('linhvu', '/tinh-nguyen-bai'));
assert.ok(!canOpen('linhvu', '/khoanh-khac'));
assert.ok(!canOpen('linhvu', '/website'));
assert.ok(!canOpen('linhvu', '/website/theme'));
assert.ok(!canOpen('linhvu', '/lien-he'));
assert.ok(!canOpen('linhvu', '/bat-dau'));
assert.ok(canOpen('truyenthong', '/video') && canOpen('truyenthong', '/khoanh-khac'));
assert.ok(!canOpen('truyenthong', '/so-ghi-chep') && !canOpen('truyenthong', '/thong-bao-day'));
assert.ok(!canOpen('quiz', '/dang-bai') && !canOpen('quiz', '/duyet'));
assert.ok(canOpen('quiz', '/do-kinh-thanh/phong/123456'));
assert.ok(!canOpen('linhvu', '/do-kinh-thanh/phong/123456'));
assert.ok(!canOpen('linhvu', '/tai-khoan'));
assert.ok(canOpen('bdh', '/chuong-trinh/abc'));
// Tạo & xem danh sách tài khoản: chỉ Trưởng ban.
for (const role of PROFILE_ROLES.filter((r) => r !== 'admin')) {
  assert.ok(!canOpen(role, '/tai-khoan') && !canOpen(role, '/tai-khoan/danh-sach'), role);
}
assert.ok(canOpen('admin', '/tai-khoan/danh-sach'));
assert.ok(!isNavActive(item('/tai-khoan'), '/tai-khoan/danh-sach'));
// Breadcrumb Topbar: mỗi mục có tiêu đề nhóm thì trả đúng nhóm đó.
for (const g of navGroups('admin')) for (const i of g.items) assert.equal(pageGroup(i.to), g.title, i.to);
assert.equal(pageGroup('/website'), '');
console.log('nav.check: OK');
