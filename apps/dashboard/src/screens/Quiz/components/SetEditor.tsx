// Soạn bộ đề Đố Kinh Thánh: nhiều vòng, 5 dạng câu (trắc nghiệm, gõ đáp án, địa chỉ Kinh Thánh, kéo chữ vào ô trống,
// nối 2 cột), ảnh cho câu bất kỳ, và dán văn bản để nhập nhanh nhiều câu.
import { useMemo, useRef, useState } from 'react';
import { FiArrowDown, FiArrowUp, FiCheck, FiClipboard, FiImage, FiPlay, FiPlus, FiTrash2, FiX } from 'react-icons/fi';
import { formatBibleRef, parseBibleRef, parseBlanks } from '@btnsg/shared';
import { emptyQuestion, isValidQuestion, type QuestionType, type QuizQuestion, type QuizRound } from '../../../api/quizApi';
import { imageUrl, uploadImage } from '../../../lib/images';
import { compressImage } from '../../../utils/imageCompress';
import { useDialog } from '../../../components/DialogProvider';
import Modal from '../../../components/Modal';
import { IMPORT_GUIDE, parseImport } from '../importText';
import Card from '../../../components/Card';

export type Draft = { id?: string; title: string; description: string; rounds: QuizRound[] };

const LETTERS = ['A', 'B', 'C', 'D'];
const TIMES = [10, 15, 20, 30, 45, 60, 90, 120];
const POINTS = [
  { value: 1000, label: 'Thường (1000)' },
  { value: 2000, label: 'Gấp đôi (2000)' },
  { value: 0, label: 'Không tính điểm' },
];
export const TYPE_LABELS: Record<QuestionType, string> = {
  choice: 'Trắc nghiệm',
  text: 'Gõ đáp án',
  ref: 'Ghi địa chỉ Kinh Thánh',
  blanks: 'Kéo chữ vào ô trống',
  match: 'Nối 2 cột',
};
const PROMPT_LABEL: Record<QuestionType, [string, string]> = {
  choice: ['Câu hỏi', 'VD: Ai là người đóng tàu?'],
  text: ['Câu hỏi', 'VD: Ai dẫn dân Y-sơ-ra-ên ra khỏi Ai Cập?'],
  ref: ['Câu Kinh Thánh (người chơi ghi địa chỉ của câu này)', 'VD: Vì Đức Chúa Trời yêu thương thế gian, đến nỗi đã ban Con một của Ngài…'],
  blanks: ['Lời dặn (không bắt buộc)', 'Mặc định: Kéo chữ vào ô trống'],
  match: ['Lời dặn (không bắt buộc)', 'VD: Nối nhân vật với sách'],
};
const countQuestions = (rounds: QuizRound[]) => rounds.reduce((n, r) => n + r.questions.length, 0);
const isBlankQuestion = (q: QuizQuestion) => JSON.stringify(q) === JSON.stringify(emptyQuestion(q.type ?? 'choice'));

type EditorProps = {
  draft: Draft;
  onChange: (d: Draft) => void;
  saving: boolean;
  onSave: (andStart?: boolean) => void;
  onCancel: () => void;
};

export default function SetEditor({ draft, onChange, saving, onSave, onCancel }: EditorProps) {
  const [importing, setImporting] = useState(false);
  const setRound = (ri: number, round: QuizRound) => onChange({ ...draft, rounds: draft.rounds.map((r, i) => (i === ri ? round : r)) });
  const setQuestion = (ri: number, qi: number, patch: Partial<QuizQuestion>) =>
    setRound(ri, { ...draft.rounds[ri], questions: draft.rounds[ri].questions.map((q, i) => (i === qi ? { ...q, ...patch } : q)) });
  const moveQuestion = (ri: number, qi: number, step: number) => {
    const qs = [...draft.rounds[ri].questions];
    const to = qi + step;
    if (to < 0 || to >= qs.length) return;
    [qs[qi], qs[to]] = [qs[to], qs[qi]];
    setRound(ri, { ...draft.rounds[ri], questions: qs });
  };

  /** Câu dán vào: có "# Vòng" thì thêm vòng mới, không thì nối vào vòng cuối. Bỏ câu trống mặc định của bộ đề mới. */
  const addImported = (rounds: QuizRound[]) => {
    let next = draft.rounds.map((r) => ({ ...r, questions: r.questions.filter((q) => !isBlankQuestion(q)) }));
    for (const r of rounds) {
      if (r.title) next.push({ title: r.title, questions: r.questions });
      else next[next.length - 1] = { ...next[next.length - 1], questions: [...next[next.length - 1].questions, ...r.questions] };
    }
    next = next.filter((r, i) => r.questions.length || i === next.length - 1);
    onChange({ ...draft, rounds: next });
    setImporting(false);
  };

  let number = 0;
  return (
    <div className="screen quiz-editor">
      <div className="page-head">
        <div>
          <h2 className="page-title">{draft.id ? 'Sửa bộ đề' : 'Bộ đề mới'}</h2>
          <p className="page-sub">Chọn dạng cho từng câu. Trả lời đúng càng nhanh càng nhiều điểm; kéo chữ và nối cột tính điểm theo phần đúng.</p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-outline" onClick={() => setImporting(true)}>
            <FiClipboard /> Dán văn bản
          </button>
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            <FiX /> Đóng
          </button>
        </div>
      </div>

      <Card className="quiz-head-card">
        <label className="field">
          <span className="field-label">Tên bộ đề</span>
          <input className="input" value={draft.title} maxLength={200} placeholder="VD: Đố vui Giáng Sinh 2026" onChange={(e) => onChange({ ...draft, title: e.target.value })} />
        </label>
        <label className="field">
          <span className="field-label">Ghi chú (không hiện cho người chơi)</span>
          <input className="input" value={draft.description} onChange={(e) => onChange({ ...draft, description: e.target.value })} />
        </label>
      </Card>

      {draft.rounds.map((round, ri) => (
        <section key={ri} className="quiz-round">
          <div className="quiz-round-head">
            <input
              className="input quiz-round-title"
              value={round.title}
              placeholder={`Vòng ${ri + 1}`}
              aria-label={`Tên vòng ${ri + 1}`}
              onChange={(e) => setRound(ri, { ...round, title: e.target.value })}
            />
            {draft.rounds.length > 1 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange({ ...draft, rounds: draft.rounds.filter((_, i) => i !== ri) })}>
                <FiTrash2 /> Xoá vòng
              </button>
            )}
          </div>

          {round.questions.map((q, qi) => (
            <QuestionCard
              key={qi}
              number={++number}
              q={q}
              first={qi === 0}
              last={qi === round.questions.length - 1}
              onChange={(patch) => setQuestion(ri, qi, patch)}
              onMove={(step) => moveQuestion(ri, qi, step)}
              onRemove={() => setRound(ri, { ...round, questions: round.questions.filter((_, i) => i !== qi) })}
            />
          ))}

          <button
            type="button"
            className="btn btn-outline quiz-add"
            onClick={() => {
              const prev = round.questions.at(-1);
              const type = prev?.type ?? 'choice';
              setRound(ri, { ...round, questions: [...round.questions, { ...emptyQuestion(type), time: prev?.time ?? emptyQuestion(type).time }] });
            }}
          >
            <FiPlus /> Thêm câu
          </button>
        </section>
      ))}

      <button
        type="button"
        className="btn btn-ghost quiz-add"
        onClick={() => onChange({ ...draft, rounds: [...draft.rounds, { title: `Vòng ${draft.rounds.length + 1}`, questions: [emptyQuestion()] }] })}
      >
        <FiPlus /> Thêm vòng
      </button>

      <div className="sticky-actions">
        <span className="save-state">
          {countQuestions(draft.rounds)} câu · {draft.rounds.length} vòng
        </span>
        <button type="button" className="btn btn-ghost" disabled={saving} onClick={onCancel}>
          Huỷ
        </button>
        <button type="button" className="btn btn-outline" disabled={saving} onClick={() => onSave(false)}>
          {saving ? 'Đang lưu…' : 'Lưu'}
        </button>
        <button type="button" className="btn btn-primary" disabled={saving} onClick={() => onSave(true)}>
          <FiPlay /> Lưu & bắt đầu chơi
        </button>
      </div>

      <ImportModal isOpen={importing} onClose={() => setImporting(false)} onImport={addImported} />
    </div>
  );
}

type CardProps = {
  number: number;
  q: QuizQuestion;
  first: boolean;
  last: boolean;
  onChange: (patch: Partial<QuizQuestion>) => void;
  onMove: (step: number) => void;
  onRemove: () => void;
};

function QuestionCard({ number, q, first, last, onChange, onMove, onRemove }: CardProps) {
  const type = q.type ?? 'choice';
  const [promptLabel, promptHint] = PROMPT_LABEL[type];
  return (
    <div className={`card quiz-q${isValidQuestion(q) ? '' : ' is-incomplete'}`}>
      <div className="quiz-q-head">
        <b>Câu {number}</b>
        <select className="select quiz-type" value={type} aria-label="Dạng câu" onChange={(e) => onChange({ type: e.target.value as QuestionType })}>
          {Object.entries(TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <span className="quiz-q-tools">
          <button type="button" className="btn btn-ghost btn-icon" aria-label="Đưa lên" disabled={first} onClick={() => onMove(-1)}>
            <FiArrowUp />
          </button>
          <button type="button" className="btn btn-ghost btn-icon" aria-label="Đưa xuống" disabled={last} onClick={() => onMove(1)}>
            <FiArrowDown />
          </button>
          <button type="button" className="btn btn-ghost btn-icon" aria-label="Xoá câu" onClick={onRemove}>
            <FiTrash2 />
          </button>
        </span>
      </div>

      <div className="quiz-q-body">
        <ImageField path={q.image ?? ''} onChange={(image) => onChange({ image })} />
        <label className="field quiz-prompt">
          <span className="field-label">{promptLabel}</span>
          <textarea className="textarea" rows={2} maxLength={500} placeholder={promptHint} value={q.prompt} onChange={(e) => onChange({ prompt: e.target.value })} />
        </label>
      </div>

      {type === 'choice' && (
        <div className="quiz-options">
          {q.options.map((opt, oi) => (
            <div key={oi} className={`quiz-option opt-${oi}${q.correct === oi ? ' is-correct' : ''}`}>
              <button type="button" className="quiz-letter" aria-pressed={q.correct === oi} title="Chọn làm đáp án đúng" onClick={() => onChange({ correct: oi })}>
                {q.correct === oi ? <FiCheck /> : LETTERS[oi]}
              </button>
              <input
                className="input"
                value={opt}
                maxLength={200}
                placeholder={oi < 2 ? `Lựa chọn ${LETTERS[oi]}` : `Lựa chọn ${LETTERS[oi]} (không bắt buộc)`}
                onChange={(e) => onChange({ options: q.options.map((o, i) => (i === oi ? e.target.value : o)) })}
              />
            </div>
          ))}
        </div>
      )}

      {(type === 'text' || type === 'ref') && (
        <label className="field">
          <span className="field-label">{type === 'text' ? 'Đáp án — mỗi dòng một cách ghi được chấp nhận' : 'Địa chỉ đúng — mỗi dòng một địa chỉ'}</span>
          <textarea
            className="textarea"
            rows={2}
            placeholder={type === 'text' ? 'Môi-se\nMoses' : 'Giăng 3:16'}
            value={(q.answers ?? []).join('\n')}
            onChange={(e) => onChange({ answers: e.target.value.split('\n') })}
          />
          <span className="quiz-hint">
            {type === 'text'
              ? 'Không phân biệt hoa/thường, dấu, khoảng trắng, gạch nối: “moi se”, “MÔISE” đều đúng với “Môi-se”. Tên/số viết khác hẳn thì thêm dòng.'
              : 'Người chơi ghi tắt, không dấu hay tiếng Anh đều được (gi 3.16, John 3:16). Đáp án chỉ có chương (Thi Thiên 23) thì ghi đúng chương là đúng; đoạn 13:4-7 thì câu nào trong đoạn cũng đúng.'}
          </span>
          {type === 'ref' && <RefPreview lines={q.answers ?? []} />}
        </label>
      )}

      {type === 'blanks' && <BlanksFields q={q} onChange={onChange} />}

      {type === 'match' && (
        <div className="field">
          <span className="field-label">Các cặp đúng (người chơi thấy cột phải đã xáo trộn)</span>
          {(q.pairs ?? []).map((p, pi) => (
            <div key={pi} className="quiz-pair">
              <input
                className="input"
                value={p.left}
                maxLength={200}
                placeholder={`Cột trái ${pi + 1}`}
                onChange={(e) => onChange({ pairs: q.pairs!.map((x, i) => (i === pi ? { ...x, left: e.target.value } : x)) })}
              />
              <span aria-hidden="true">→</span>
              <input
                className="input"
                value={p.right}
                maxLength={200}
                placeholder={`Cột phải ${pi + 1}`}
                onChange={(e) => onChange({ pairs: q.pairs!.map((x, i) => (i === pi ? { ...x, right: e.target.value } : x)) })}
              />
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                aria-label="Xoá cặp"
                disabled={(q.pairs ?? []).length <= 2}
                onClick={() => onChange({ pairs: q.pairs!.filter((_, i) => i !== pi) })}
              >
                <FiX />
              </button>
            </div>
          ))}
          {(q.pairs ?? []).length < 8 && (
            <button type="button" className="btn btn-ghost btn-sm quiz-add-pair" onClick={() => onChange({ pairs: [...(q.pairs ?? []), { left: '', right: '' }] })}>
              <FiPlus /> Thêm cặp
            </button>
          )}
        </div>
      )}

      <div className="quiz-q-meta">
        <label className="field">
          <span className="field-label">Thời gian</span>
          <select className="select" value={q.time} onChange={(e) => onChange({ time: Number(e.target.value) })}>
            {[...new Set([...TIMES, q.time])].sort((a, b) => a - b).map((t) => (
              <option key={t} value={t}>
                {t} giây
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field-label">Điểm</span>
          <select className="select" value={q.points} onChange={(e) => onChange({ points: Number(e.target.value) })}>
            {[...POINTS, ...(POINTS.some((p) => p.value === q.points) ? [] : [{ value: q.points, label: `${q.points} điểm` }])].map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field quiz-scripture">
          <span className="field-label">Câu Kinh Thánh (hiện khi công bố đáp án)</span>
          <input className="input" maxLength={200} placeholder="VD: Sáng Thế Ký 6:14" value={q.scripture} onChange={(e) => onChange({ scripture: e.target.value })} />
        </label>
      </div>
    </div>
  );
}

function RefPreview({ lines }: { lines: string[] }) {
  const filled = lines.map((l) => l.trim()).filter(Boolean);
  if (!filled.length) return null;
  return (
    <span className="quiz-chips">
      {filled.map((line, i) => {
        const ref = parseBibleRef(line);
        return (
          <span key={i} className={`badge ${ref ? 'badge-green' : 'badge-red'}`}>
            {ref ? `✓ ${formatBibleRef(ref)}` : `✗ Không hiểu “${line}”`}
          </span>
        );
      })}
    </span>
  );
}

function BlanksFields({ q, onChange }: { q: QuizQuestion; onChange: (patch: Partial<QuizQuestion>) => void }) {
  const { blanks } = useMemo(() => parseBlanks(q.sentence ?? ''), [q.sentence]);
  return (
    <>
      <label className="field">
        <span className="field-label">Câu cần điền — đặt chữ cần kéo vào trong [ngoặc vuông]</span>
        <textarea
          className="textarea"
          rows={2}
          placeholder="Ban đầu có [Ngôi Lời], Ngôi Lời ở cùng [Đức Chúa Trời], và Ngôi Lời là [Đức Chúa Trời]."
          value={q.sentence ?? ''}
          onChange={(e) => onChange({ sentence: e.target.value })}
        />
      </label>
      <label className="field">
        <span className="field-label">Chữ gây nhiễu (không bắt buộc, cách nhau dấu phẩy)</span>
        <input
          className="input"
          placeholder="Môi-se, Thánh Linh"
          value={(q.distractors ?? []).join(',')}
          onChange={(e) => onChange({ distractors: e.target.value.split(',') })}
        />
      </label>
      <span className="quiz-chips">
        {blanks.length ? (
          [...blanks, ...(q.distractors ?? []).map((d) => d.trim()).filter(Boolean)].map((w, i) => (
            <span key={i} className={`badge ${i < blanks.length ? 'badge-brand' : 'badge-grey'}`}>
              {w}
            </span>
          ))
        ) : (
          <span className="quiz-hint">Chưa có ô trống — thêm [ ] quanh chữ cần điền.</span>
        )}
      </span>
    </>
  );
}

/** Ảnh câu hỏi: nén ≤1600px ~300KB rồi tải vào kho ảnh (site/<uuid>), hiện cả trên máy chiếu và điện thoại. */
function ImageField({ path, onChange }: { path: string; onChange: (path: string) => void }) {
  const { notify } = useDialog();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const { blob } = await compressImage(file);
      const key = `site/${crypto.randomUUID()}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
      await uploadImage(key, blob);
      onChange(key);
    } catch (error) {
      notify(`Không tải được ảnh: ${(error as Error).message}`, 'error');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <div className={`quiz-image${path ? ' has-image' : ''}`}>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
      {path ? (
        <>
          <img src={imageUrl(path)} alt="" />
          <span className="quiz-image-tools">
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => input.current?.click()}>
              Đổi
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange('')}>
              Bỏ
            </button>
          </span>
        </>
      ) : (
        <button type="button" className="quiz-image-add" disabled={busy} onClick={() => input.current?.click()}>
          <FiImage />
          <span>{busy ? 'Đang tải…' : 'Thêm ảnh'}</span>
        </button>
      )}
    </div>
  );
}

function ImportModal({ isOpen, onClose, onImport }: { isOpen: boolean; onClose: () => void; onImport: (rounds: QuizRound[]) => void }) {
  const [text, setText] = useState('');
  const result = useMemo(() => parseImport(text), [text]);
  const done = () => {
    onImport(result.rounds);
    setText('');
  };
  return (
    <Modal
      title="Dán văn bản để thêm nhiều câu"
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      footer={
        <>
          <span className="quiz-import-count">
            {text.trim() ? `Đọc được ${result.count} câu${result.errors.length ? ` · ${result.errors.length} chỗ cần sửa` : ''}` : ''}
          </span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Huỷ
          </button>
          <button type="button" className="btn btn-primary" disabled={!result.count} onClick={done}>
            <FiPlus /> Thêm {result.count || ''} câu
          </button>
        </>
      }
    >
      <div className="quiz-import">
        <textarea
          className="textarea"
          rows={18}
          autoFocus
          placeholder="Dán câu hỏi vào đây (xem mẫu bên cạnh)…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <aside>
          <b>Cách ghi</b> — mỗi câu cách nhau 1 dòng trống:
          <ul>
            <li>
              <code>A. …</code> lựa chọn, đánh <code>*</code> ở lựa chọn đúng (hoặc dòng <code>Đáp án: B</code>)
            </li>
            <li>
              <code>= Môi-se | Moses</code> gõ đáp án
            </li>
            <li>
              <code>@ Giăng 3:16</code> ghi địa chỉ Kinh Thánh
            </li>
            <li>
              <code>[chữ]</code> trong câu → kéo chữ vào ô trống; <code>~ chữ nhiễu, …</code>
            </li>
            <li>
              <code>Trái -&gt; Phải</code> nối 2 cột (mỗi cặp 1 dòng)
            </li>
            <li>
              <code># Vòng 2</code> vòng mới · <code>&gt; Sáng 6:14</code> câu Kinh Thánh · <code>Thời gian: 30</code> · <code>Điểm: 2000</code>
            </li>
          </ul>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setText(IMPORT_GUIDE)}>
            Chép mẫu vào ô
          </button>
          {result.errors.length > 0 && (
            <ul className="quiz-import-errors">
              {result.errors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </Modal>
  );
}
