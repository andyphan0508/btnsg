// Đố Kinh Thánh — chấm câu trả lời gõ tay. Dùng chung cho Worker (chấm điểm), dashboard (soạn đề) và landing (gợi ý).
//   - Đáp án chữ: bỏ hoa/thường, dấu tiếng Việt, khoảng trắng, gạch nối, dấu câu → "Môi-se" = "moi se" = "MÔISE".
//   - Địa chỉ Kinh Thánh: hiểu tên đầy đủ, viết tắt, không dấu, tiếng Anh; "Giăng 3:16" = "gi 3.16" = "John 3 16".

/** Khoá so sánh: chữ thường, bỏ dấu, đ→d, chỉ giữ chữ + số. */
export const answerKey = (text: string): string =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

/** Câu trả lời gõ tay khớp một trong các cách ghi được chấp nhận. */
export const textMatches = (input: string, accepted: string[]): boolean => {
  const key = answerKey(input);
  return key !== '' && accepted.some((a) => answerKey(a) === key);
};

// [tên hiển thị, các cách viết khác] — theo bản Truyền Thống 1925 (HTTL) + bản 2011 + tiếng Anh.
const BOOKS: [string, string[]][] = [
  ['Sáng Thế Ký', ['sang', 'st', 'genesis', 'gen']],
  ['Xuất Ê-díp-tô Ký', ['xuat', 'xh', 'xuat ai cap ky', 'exodus']],
  ['Lê-vi Ký', ['le', 'lv', 'levi', 'leviticus', 'lev']],
  ['Dân Số Ký', ['dan', 'ds', 'dan so', 'numbers', 'num']],
  ['Phục Truyền Luật Lệ Ký', ['phuc', 'pt', 'phuc truyen', 'deuteronomy', 'deut']],
  ['Giô-suê', ['gios', 'gs', 'joshua', 'josh']],
  ['Các Quan Xét', ['quan xet', 'qx', 'cqx', 'judges']],
  ['Ru-tơ', ['ru', 'rt', 'ruth']],
  ['1 Sa-mu-ên', ['1 sa', '1 sm', '1 samuel', '1 sam']],
  ['2 Sa-mu-ên', ['2 sa', '2 sm', '2 samuel', '2 sam']],
  ['1 Các Vua', ['1 vua', '1 v', '1 kings', '1 ki']],
  ['2 Các Vua', ['2 vua', '2 v', '2 kings', '2 ki']],
  ['1 Sử Ký', ['1 su', '1 sk', '1 chronicles', '1 chr']],
  ['2 Sử Ký', ['2 su', '2 sk', '2 chronicles', '2 chr']],
  ['E-xơ-ra', ['exr', 'er', 'ezra']],
  ['Nê-hê-mi', ['ne', 'nh', 'nehemiah', 'neh']],
  ['Ê-xơ-tê', ['ext', 'et', 'esther', 'est']],
  ['Gióp', ['gp', 'job']],
  ['Thi Thiên', ['thi', 'tt', 'psalms', 'psalm', 'ps', 'thanh thi']],
  ['Châm Ngôn', ['cham', 'cn', 'proverbs', 'prov']],
  ['Truyền Đạo', ['truyen', 'td', 'ecclesiastes', 'eccl']],
  ['Nhã Ca', ['nha', 'nc', 'song of songs', 'song of solomon', 'diem ca']],
  ['Ê-sai', ['es', 'isaiah', 'isa']],
  ['Giê-rê-mi', ['gie', 'gr', 'jeremiah', 'jer']],
  ['Ca Thương', ['ca', 'ct', 'lamentations', 'lam']],
  ['Ê-xê-chi-ên', ['exe', 'ezekiel', 'ezek']],
  ['Đa-ni-ên', ['da', 'dn', 'daniel']],
  ['Ô-sê', ['os', 'hosea']],
  ['Giô-ên', ['joel']],
  ['A-mốt', ['am', 'amos']],
  ['Áp-đia', ['ap', 'obadiah']],
  ['Giô-na', ['gn', 'jonah']],
  ['Mi-chê', ['mi', 'micah']],
  ['Na-hum', ['na', 'nahum']],
  ['Ha-ba-cúc', ['hab', 'habakkuk']],
  ['Sô-phô-ni', ['so', 'sp', 'zephaniah']],
  ['A-ghê', ['ag', 'haggai']],
  ['Xa-cha-ri', ['xa', 'xc', 'zechariah', 'zech']],
  ['Ma-la-chi', ['mal', 'ml', 'malachi']],
  ['Ma-thi-ơ', ['ma', 'mt', 'matthew', 'matt']],
  ['Mác', ['mc', 'mark']],
  ['Lu-ca', ['lu', 'lc', 'luke']],
  ['Giăng', ['gi', 'john', 'jn']],
  ['Công Vụ Các Sứ Đồ', ['cong vu', 'cv', 'acts']],
  ['Rô-ma', ['ro', 'rm', 'romans', 'rom']],
  ['1 Cô-rinh-tô', ['1 co', '1 cr', '1 corinthians', '1 cor']],
  ['2 Cô-rinh-tô', ['2 co', '2 cr', '2 corinthians', '2 cor']],
  ['Ga-la-ti', ['ga', 'gl', 'galatians', 'gal']],
  ['Ê-phê-sô', ['ep', 'eph', 'ephesians']],
  ['Phi-líp', ['phi', 'phil', 'php', 'philippians']],
  ['Cô-lô-se', ['co', 'cl', 'colossians', 'col']],
  ['1 Tê-sa-lô-ni-ca', ['1 te', '1 tx', '1 thessalonians', '1 thess']],
  ['2 Tê-sa-lô-ni-ca', ['2 te', '2 tx', '2 thessalonians', '2 thess']],
  ['1 Ti-mô-thê', ['1 ti', '1 tm', '1 timothy', '1 tim']],
  ['2 Ti-mô-thê', ['2 ti', '2 tm', '2 timothy', '2 tim']],
  ['Tít', ['titus']],
  ['Phi-lê-môn', ['phlm', 'plm', 'philemon']],
  ['Hê-bơ-rơ', ['he', 'hebrews', 'heb']],
  ['Gia-cơ', ['gia', 'gc', 'james']],
  ['1 Phi-e-rơ', ['1 phi', '1 pe', '1 peter', '1 pet']],
  ['2 Phi-e-rơ', ['2 phi', '2 pe', '2 peter', '2 pet']],
  ['1 Giăng', ['1 gi', '1 john', '1 jn']],
  ['2 Giăng', ['2 gi', '2 john', '2 jn']],
  ['3 Giăng', ['3 gi', '3 john', '3 jn']],
  ['Giu-đe', ['giu', 'jude']],
  ['Khải Huyền', ['khai', 'kh', 'revelation', 'rev']],
];

const ALIAS = new Map<string, number>();
const FULL_KEYS: [string, number][] = [];
BOOKS.forEach(([name, aliases], i) => {
  FULL_KEYS.push([answerKey(name), i]);
  for (const a of [name, ...aliases]) if (!ALIAS.has(answerKey(a))) ALIAS.set(answerKey(a), i);
});

/** Tên sách → số thứ tự (0–65). Khớp tên/viết tắt, hoặc phần đầu tên đầy đủ (≥3 ký tự) nếu chỉ khớp đúng 1 sách. */
const findBook = (raw: string): number | undefined => {
  const key = answerKey(raw.replace(/^\s*(iii|ii|i)\s+(?=\D)/i, (m) => String(m.trim().length) + ' '));
  if (!key) return undefined;
  const exact = ALIAS.get(key);
  if (exact !== undefined) return exact;
  if (key.replace(/^\d/, '').length < 3) return undefined;
  const hits = FULL_KEYS.filter(([full]) => full.startsWith(key));
  return hits.length === 1 ? hits[0][1] : undefined;
};

export type BibleRef = { book: number; chapter: number; verse?: number; verseEnd?: number };

/** "Giăng 3:16", "gi 3.16", "1 Cô-rinh-tô 13:4-7", "Thi Thiên 23" → BibleRef; không hiểu → null. */
export const parseBibleRef = (input: string): BibleRef | null => {
  const m = String(input ?? '')
    .trim()
    .match(/^(.*?[^\d\s:.,-][^\d]*?)\s*(\d{1,3})(?:\s*[:.,\s]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?\s*$/);
  if (!m) return null;
  const book = findBook(m[1]);
  if (book === undefined) return null;
  const ref: BibleRef = { book, chapter: Number(m[2]) };
  if (m[3]) ref.verse = Number(m[3]);
  if (m[4] && Number(m[4]) > Number(m[3])) ref.verseEnd = Number(m[4]);
  return ref;
};

export const formatBibleRef = (ref: BibleRef): string =>
  `${BOOKS[ref.book][0]} ${ref.chapter}${ref.verse ? `:${ref.verse}${ref.verseEnd ? `-${ref.verseEnd}` : ''}` : ''}`;

/**
 * Địa chỉ người chơi ghi có khớp đáp án không. Đáp án chỉ có chương → đúng sách + chương là được;
 * đáp án là đoạn câu (3:16-18) → câu ghi nằm trong đoạn đó là được.
 */
export const refMatches = (input: string, accepted: string[]): boolean => {
  const got = parseBibleRef(input);
  if (!got) return false;
  return accepted.some((answer) => {
    const want = parseBibleRef(answer);
    if (!want || want.book !== got.book || want.chapter !== got.chapter) return false;
    if (!want.verse) return true;
    if (!got.verse) return false;
    const end = want.verseEnd ?? want.verse;
    return got.verse >= want.verse && (got.verseEnd ?? got.verse) <= end;
  });
};

/** "Ban đầu có [Ngôi Lời], Ngôi Lời ở cùng [Đức Chúa Trời]" → đoạn chữ xen ô trống (null) + đáp án từng ô. */
export const parseBlanks = (sentence: string): { parts: (string | null)[]; blanks: string[] } => {
  const parts: (string | null)[] = [];
  const blanks: string[] = [];
  const re = /\[([^\]]+)\]/g;
  let last = 0;
  for (let m = re.exec(sentence); m; m = re.exec(sentence)) {
    if (m.index > last) parts.push(sentence.slice(last, m.index));
    const word = m[1].trim();
    if (word) {
      parts.push(null);
      blanks.push(word);
    } else parts.push(m[0]);
    last = re.lastIndex;
  }
  if (last < sentence.length) parts.push(sentence.slice(last));
  return { parts, blanks };
};
