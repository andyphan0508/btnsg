// Tự kiểm tra chuẩn hoá nội dung landing: npx tsx packages/shared/src/siteContent.check.ts
import assert from 'node:assert/strict';
// @ts-expect-error — file JS thuần của landing, không có kiểu
import { slugify as slugJs } from '../../../apps/landing/api/_slug.js';
import { activitySlugs, mergeSiteContent, sameTag, SITE_SECTIONS, slugify, toSiteImageUrl } from './siteContent';

const defaults = mergeSiteContent(null);
for (const section of SITE_SECTIONS) assert.deepEqual(defaults[section.key], section.defaults, `mặc định ${section.key}`);

// Ghép lại lần nữa không đổi gì (kể cả thứ tự key) — dashboard dựa vào đây để biết mục nào chưa lưu.
assert.equal(JSON.stringify(mergeSiteContent(defaults)), JSON.stringify(defaults), 'ghép lặp phải giữ nguyên');

const merged = mergeSiteContent({
  general: { brand: 'BTN', facebook: 'javascript:alert(1)' }, // ô thiếu → mặc định, link độc → rỗng
  board: [{ name: 'A', duties: 'x\n\n y ' }, 'rác'], // chuỗi nhiều dòng → mảng; mục sai kiểu → mục trống
  links: { not: 'a list' }, // danh sách sai kiểu → mặc định
  stats: [], // xoá hết là hợp lệ
});
const general = merged.general as Record<string, unknown>;
assert.equal(general.brand, 'BTN');
assert.equal(general.facebook, '');
assert.equal(general.mission, 'TẤT CẢ VÌ NGƯỜI CHƯA ĐƯỢC CỨU');
assert.deepEqual(merged.board, [
  { name: 'A', role: '', duties: ['x', 'y'], photo: '' },
  { name: '', role: '', duties: [], photo: '' },
]);
assert.deepEqual(merged.links, SITE_SECTIONS.find((s) => s.key === 'links')!.defaults);
assert.deepEqual(merged.stats, []);

const id = '1AbCdEfGhIjKlMnOpQrStUvWxYz012345';
assert.equal(toSiteImageUrl(`https://drive.google.com/file/d/${id}/view?usp=sharing`, 800), `https://lh3.googleusercontent.com/d/${id}=w800-rw`);
assert.equal(toSiteImageUrl(id, 800), `https://lh3.googleusercontent.com/d/${id}=w800-rw`);
assert.equal(toSiteImageUrl('https://example.com/a.jpg'), 'https://example.com/a.jpg');
assert.equal(toSiteImageUrl('javascript:alert(1)'), '');
assert.equal(toSiteImageUrl('http://insecure.example/a.jpg'), '');

// Thẻ đã lưu trước khi có ô ảnh/tag → ô mới để trống (landing dùng ảnh dự phòng).
const ministries = mergeSiteContent({ ministries: [{ title: 'Bồi linh', tag: ' Trại  hè ' }] }).ministries as Record<string, unknown>[];
assert.equal(ministries[0].image, '');
assert.equal(ministries[0].tag, 'Trại hè');
// Tag: NFC + không phân biệt hoa thường ("Hè" dựng sẵn vs tổ hợp dấu).
assert.ok(sameTag('Trại Hè', 'trại he\u0300'));
assert.ok(!sameTag('', ''));

// Đường dẫn trang hoạt động: bỏ dấu, ô slug thắng tên, trùng thì đánh số.
assert.equal(slugify('Ban Điều Hành cầu nguyện'), 'ban-dieu-hanh-cau-nguyen');
// Bản copy JS cho API landing (đường dẫn bài /tinh-nguyen/<slug>) phải ra cùng kết quả.
for (const title of ['Khoe về thập tự giá', 'Đáng yêu thương & công chính!', '  Hồi trời: lời dặn  ']) {
  assert.equal(slugJs(title), slugify(title), title);
}
assert.deepEqual(activitySlugs([{ what: 'Học Kinh Thánh' }, { what: 'Học Kinh Thánh' }, { what: 'Tập hát', slug: 'Tap Hat!' }, { what: '' }]), [
  'hoc-kinh-thanh',
  'hoc-kinh-thanh-2',
  'tap-hat',
  'hoat-dong-4',
]);

console.log('siteContent: OK');
