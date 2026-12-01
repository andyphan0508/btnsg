// Tự kiểm tra: node apps/landing/api/devotion-import.check.mjs  (mẫu rút từ RSS thật của httlvn.org)
import assert from 'node:assert/strict';
import { parseItem, pickNew } from './devotion-import.js';
import { parseMarkdown } from '../src/lib/markdown.js';

const item = `<title>Đức Chúa Trời Công Bình &#8211; 1/12/2026</title>
<link>https://httlvn.org/duc-chua-troi-1-12-2026.html</link>
<content:encoded><![CDATA[<audio class="wp-audio-shortcode" controls="controls"><source src="https://data.httlvn.org/Media/hbcmn/01-12-2026.mp3?_=1" /><a href="x">x</a></audio>
<p>&nbsp;</p>
<p style="text-align: justify;"><strong><em>Phục Truyền</em></strong><strong> 32:4-12</strong></p>
<p style="text-align: justify;"><em>“Công việc của Hòn Đá là trọn vẹn” </em><em>(câu 4</em><em>)</em></p>
<p><strong>Câu hỏi suy ngẫm</strong>: Ông Môi-se nhận biết gì?</p>
<p><em>Lạy Chúa, xin giúp con. </em><em><em style="font-family: Verdana;"><span>Nhân danh Đức Chúa Giê-xu Christ, Amen!</span></em></em></p>
<p><strong>Đọc Kinh Thánh trong ba năm: <em>Truyền Đạo</em> 6</strong></p>
<p><span><a href="https://www.youtube.com/c/bhkthn" target="_blank">https://www.youtube.com/c/bhkthn</a></span></p>
]]></content:encoded>
<enclosure url="https://data.httlvn.org/Media/hbcmn/01-12-2026.mp3" length="1" type="audio/mpeg" />`;

const p = parseItem(item);
assert.equal(p.title, 'Đức Chúa Trời Công Bình');
assert.equal(p.date, '2026-12-01');
assert.equal(p.scripture, 'Phục Truyền 32:4-12');
assert.equal(p.description, '“Công việc của Hòn Đá là trọn vẹn” (câu 4)');
assert.ok(!p.content.includes('32:4-12'), 'câu Kinh Thánh hiện ở ô riêng, không lặp trong bài');
assert.ok(p.content.includes('*Lạy Chúa, xin giúp con. Nhân danh Đức Chúa Giê-xu Christ, Amen!*'));
assert.ok(p.content.includes('**Đọc Kinh Thánh trong ba năm: Truyền Đạo 6**'));
assert.ok(p.content.includes('[Nghe bài đọc (MP3)](https://data.httlvn.org/Media/hbcmn/01-12-2026.mp3)'));
assert.ok(p.content.endsWith('(https://httlvn.org/duc-chua-troi-1-12-2026.html)'), 'luôn ghi nguồn');

// Landing đọc ra không còn dấu * hay thẻ HTML trơ.
const leaked = parseMarkdown(p.content)
  .flatMap((b) => b.spans ?? [])
  .filter((s) => s.type === 'text' && /[*<>]/.test(s.text));
assert.deepEqual(leaked, []);

assert.equal(parseItem('<title>Không có ngày</title>'), null);

const it = (date, title = 't') => ({ date, title });
const TAG = 'Bài Học Kinh Thánh Hàng Ngày';
const feed = [it('2026-12-06'), it('2026-12-05', 'A'), it('2026-12-04', 'B'), it('2026-12-03', 'C'), it('2026-12-02')];
const have = [
  { date: '2026-12-04', title: 'Khác', tags: [TAG] }, // đã tự đăng (httlvn sửa tiêu đề sau)
  { date: '2026-12-03', title: ' c ', tags: [] }, // Ban đăng tay cùng tiêu đề
  { date: '2026-12-05', title: 'Bài Ban tự viết', tags: [] }, // khác tiêu đề → không chặn
];
assert.deepEqual(pickNew(feed, have, '2026-12-05').map((x) => x.date), ['2026-12-05'], 'chỉ hôm nay + bù 2 ngày, bỏ bài đã có, bỏ bài ngày mai');
assert.deepEqual(pickNew([it('2026-12-01'), it('2026-11-30')], [], '2026-12-01'), [], 'chưa tới ngày bắt đầu 02/12 thì không đăng gì');
assert.deepEqual(pickNew([it('2026-12-03'), it('2026-12-02'), it('2026-12-01')], [], '2026-12-03').map((x) => x.date), ['2026-12-03', '2026-12-02'], 'không bù trước 02/12');

console.log('devotion-import: OK');
