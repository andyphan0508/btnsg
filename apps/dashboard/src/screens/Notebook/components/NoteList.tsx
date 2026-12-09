import { NOTE_CATEGORY_LABELS, stripHtmlToText, type Note } from '@btnsg/shared';
import EmptyState from '../../../components/EmptyState';
import { formatDate } from '../../../utils/format';
import { FiBookOpen, FiChevronRight } from 'react-icons/fi';
import type { Density } from './NoteListToolbar';
import Card from '../../../components/Card';

type NoteListProps = {
  notes: Note[];
  totalCount: number;
  deletingNoteId: string | null;
  togglingNoteId?: string | null;
  density: Density;
  onOpen: (note: Note) => void;
  onDelete: (note: Note) => void;
  onTogglePublish?: (note: Note) => void;
};

/** Rút gọn nội dung Rich Text HTML / Markdown thành đoạn xem trước dạng chữ thường. */
const previewText = (markdown: string, maxLen = 160): string => {
  const plain = stripHtmlToText(markdown);
  return plain.length > maxLen ? `${plain.slice(0, maxLen)}…` : plain;
};

const NoteList = ({
  notes,
  totalCount,
  deletingNoteId,
  togglingNoteId = null,
  density,
  onOpen,
  onDelete,
  onTogglePublish,
}: NoteListProps) => {
  const styles = createStyles(density);
  const isCompact = density === 'compact';

  if (totalCount === 0) {
    return (
      <Card>
        <EmptyState icon={<FiBookOpen />} title="Chưa có ghi chép nào" hint="Bấm “+ Ghi chép mới” để soạn ghi chú hoặc lưu bài giảng đầu tiên." />
      </Card>
    );
  }

  if (notes.length === 0) {
    return (
      <Card>
        <EmptyState icon={<FiBookOpen />} title="Không tìm thấy kết quả phù hợp" hint="Thử đổi từ khoá hoặc bỏ bớt bộ lọc." />
      </Card>
    );
  }

  return (
    <div style={styles.list}>
      {notes.map((note) => (
        <div
          className="card card-hover"
          key={note.id}
          style={styles.card}
          role="button"
          tabIndex={0}
          onClick={() => onOpen(note)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') onOpen(note);
          }}
        >
          <div style={styles.head}>
            <div style={styles.titleWrap}>
              <span className={`badge ${note.category === 'bai_giang' ? 'badge-navy' : 'badge-grey'}`}>
                {NOTE_CATEGORY_LABELS[note.category]}
              </span>
              {note.category === 'bai_giang' && (
                <span className={`badge ${note.published ? 'badge-green' : 'badge-amber'}`}>
                  {note.published ? 'Đang hiện trên web' : 'Chưa công khai'}
                </span>
              )}
              <span className="cell-strong" style={styles.title}>{note.title}</span>
            </div>
            <div style={styles.actions}>
              {note.category === 'bai_giang' && onTogglePublish && (
                <button
                  type="button"
                  className={`btn btn-sm ${note.published ? 'btn-outline' : 'btn-primary'}`}
                  disabled={togglingNoteId === note.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onTogglePublish(note);
                  }}
                >
                  {togglingNoteId === note.id
                    ? 'Đang cập nhật…'
                    : note.published
                      ? 'Tạm ẩn'
                      : 'Đăng lên web'}
                </button>
              )}
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={deletingNoteId === note.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(note);
                }}
              >
                {deletingNoteId === note.id ? 'Đang xoá…' : 'Xoá'}
              </button>
              <FiChevronRight style={styles.chevron} />
            </div>
          </div>

          <div className="cell-muted" style={styles.meta}>
            {note.date ? formatDate(note.date) : ''}
            {note.speaker ? ` · ${note.speaker}` : ''}
            {note.scripture ? ` · ${note.scripture}` : ''}
          </div>

          {!isCompact && note.content.trim() && <p style={styles.content}>{previewText(note.content)}</p>}

          {note.tags.length > 0 && (
            <div style={styles.tagRow}>
              {note.tags.map((tag) => (
                <span key={tag} className="badge badge-grey">#{tag}</span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default NoteList;

const createStyles = (density: Density) => {
  const compact = density === 'compact';
  return {
    list: { display: 'flex', flexDirection: 'column' as const, gap: compact ? 8 : 14 },
    card: { cursor: 'pointer', padding: compact ? 14 : 22 },
    head: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 10,
      flexWrap: 'wrap' as const,
    },
    titleWrap: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' as const },
    title: { fontSize: compact ? '0.92rem' : '1.02rem' },
    actions: { display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 },
    chevron: { color: 'var(--ink-3, #98897b)', flexShrink: 0 },
    meta: { marginTop: compact ? 4 : 8, fontSize: compact ? '0.78rem' : '0.85rem' },
    content: { marginTop: 10, color: 'var(--ink-2)' },
    tagRow: { display: 'flex', flexWrap: 'wrap' as const, gap: 6, marginTop: compact ? 6 : 10 },
  };
};
