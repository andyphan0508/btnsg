// npx tsx src/components/components.check.tsx — component nền phải render đúng DOM như markup cũ.
import assert from 'node:assert/strict';
import { renderToStaticMarkup as html } from 'react-dom/server';
import Card from './Card';
import Field from './Field';
import FormError from './FormError';
import PageHeader from './PageHeader';

const same = (a: JSX.Element, b: JSX.Element) => assert.equal(html(a), html(b));

same(
  <PageHeader eyebrow="Sinh hoạt" title="Lịch" subtitle={<>Có {3} buổi</>} actions={<div style={{ display: 'flex' }}><button>+</button></div>} />,
  <div className="page-head">
    <div>
      <span className="page-eyebrow">Sinh hoạt</span>
      <h2>Lịch</h2>
      <p className="page-sub">Có {3} buổi</p>
    </div>
    <div style={{ display: 'flex' }}><button>+</button></div>
  </div>,
);
same(<PageHeader title="Tin nhắn" />, <div className="page-head"><div><h2>Tin nhắn</h2></div></div>);

same(
  <Field label="Họ tên" htmlFor="n" wide style={{ margin: 0 }}><input id="n" className="input" /></Field>,
  <div className="field span-2" style={{ margin: 0 }}><label className="field-label" htmlFor="n">Họ tên</label><input id="n" className="input" /></div>,
);
same(
  <Field label="Ghi chú"><textarea /><span>gợi ý</span></Field>,
  <div className="field"><label className="field-label">Ghi chú</label><textarea /><span>gợi ý</span></div>,
);

same(<Card title="Tóm tắt" className="card-hover"><p>x</p></Card>, <div className="card card-hover"><div className="card-title">Tóm tắt</div><p>x</p></div>);
same(<Card><p>x</p></Card>, <div className="card"><p>x</p></div>);

same(<FormError message="Lỗi" />, <div className="form-error" role="alert">Lỗi</div>);
assert.equal(html(<FormError message={null} />), '');

console.log('components.check: OK');
