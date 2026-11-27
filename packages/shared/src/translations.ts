/**
 * Bảng dịch tiếng Việt → tiếng Anh cho landing: chữ giao diện (nút, nhãn, trạng thái) và nội dung
 * trang đang hiển thị. Khoá là câu tiếng Việt nguyên văn; `{tên}` là chỗ điền giá trị (giữ nguyên
 * trong bản dịch). Câu chưa có ở đây → hiện tiếng Việt.
 * Nội dung chỉnh trong dashboard: ưu tiên ô "English" của chính mục đó, bảng này chỉ là bản dịch sẵn.
 */
export const EN_TRANSLATIONS: Record<string, string> = {};

/** Cùng một câu có thể khác dạng mã Unicode (iPhone/Windows) hoặc khoảng trắng — quy về một dạng. */
const translationKey = (text: string): string => text.normalize('NFC').trim().replace(/\s+/g, ' ');

const lookup = new Map(Object.entries(EN_TRANSLATIONS).map(([vi, en]) => [translationKey(vi), en]));

export const translateVi = (text: string): string | undefined => lookup.get(translationKey(text));
