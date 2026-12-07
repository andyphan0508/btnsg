// Hàng chờ duyệt (bảng change_requests — migration 0017).
// BĐH / Linh vụ / Truyền thông không ghi thẳng nội dung web: mỗi lần lưu/xoá thành 1 yêu cầu,
// Trưởng ban bấm Duyệt thì dashboard (quyền admin) ghi giúp, hoặc Trả lại kèm nhận xét.

import { needsReview, type ProfileRole } from '@btnsg/shared';
import { supabase } from '../lib/supabase';
import { deleteImages, deleteStoredUrl } from '../lib/images';
import { sendPushMessage, type PushMessageInput } from './pushApi';

export type ChangeTable = 'posts' | 'moments' | 'notes' | 'programs' | 'site_content' | 'push';
export type ChangeOp = 'insert' | 'update' | 'delete' | 'send';
export type ChangeStatus = 'pending' | 'returned' | 'approved';
type Json = Record<string, unknown>;

export type ChangeRequest = {
  id: string;
  table: ChangeTable;
  op: ChangeOp;
  rowId: string;
  payload: Json;
  before: Json | null;
  summary: string;
  status: ChangeStatus;
  reviewNote: string;
  authorId: string;
  authorName: string;
  reviewedBy: string;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type Row = {
  id: string;
  table_name: ChangeTable;
  op: ChangeOp;
  row_id: string;
  payload: Json;
  before: Json | null;
  summary: string;
  status: ChangeStatus;
  review_note: string;
  author_id: string;
  author_name: string;
  reviewed_by: string;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

const fromRow = (r: Row): ChangeRequest => ({
  id: r.id,
  table: r.table_name,
  op: r.op,
  rowId: r.row_id,
  payload: r.payload ?? {},
  before: r.before,
  summary: r.summary,
  status: r.status,
  reviewNote: r.review_note,
  authorId: r.author_id,
  authorName: r.author_name,
  reviewedBy: r.reviewed_by,
  reviewedAt: r.reviewed_at,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const client = () => {
  if (!supabase) throw new Error('Supabase chưa được cấu hình');
  return supabase;
};

const fail = (error: { message?: string; code?: string }): never => {
  if (error.code === '42P01' || error.code === 'PGRST205' || /change_requests.*(schema cache|does not exist)/i.test(error.message ?? '')) {
    throw new Error('Cần chạy migration 0017 trong Supabase (supabase/migrations/0017_change_requests.sql) trước.');
  }
  throw new Error(error.message || 'Lỗi hàng chờ duyệt.');
};

// ---------- Người đang đăng nhập (AuthContext đặt) ----------
let me: { id: string; name: string; role?: ProfileRole } = { id: '', name: '' };
export const setChangeAuthor = (profile: { id: string; fullName: string; role: ProfileRole } | null): void => {
  me = profile ? { id: profile.id, name: profile.fullName, role: profile.role } : { id: '', name: '' };
};
/** Thay đổi nội dung web của người này phải chờ Trưởng ban duyệt. */
export const reviewMode = (): boolean => Boolean(supabase) && needsReview(me.role);
export const currentUserId = (): string => me.id;

let lastStagedAt = 0;
/** Vừa gửi yêu cầu (vài giây trước) — DialogProvider đổi lời báo "Đã lưu" thành "Đã gửi chờ duyệt". */
export const stagedRecently = (): boolean => Date.now() - lastStagedAt < 4000;

const PK: Record<Exclude<ChangeTable, 'site_content' | 'push'>, string> = { posts: 'id', moments: 'id', notes: 'id', programs: 'id' };

/** Dòng hiện tại (để so sánh khi duyệt). site_content: { key: value } của các mục trong payload. */
const currentOf = async (table: ChangeTable, rowId: string, payload: Json): Promise<Json | null> => {
  if (table === 'push') return null;
  if (table === 'site_content') {
    const { data, error } = await client().from('site_content').select('key, value').in('key', Object.keys(payload));
    if (error) fail(error);
    return Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  }
  const { data, error } = await client().from(table).select('*').eq(PK[table], rowId).maybeSingle();
  if (error) fail(error);
  return (data as Json | null) ?? null;
};

/**
 * Gửi thay đổi chờ duyệt. Mỗi người chỉ giữ 1 yêu cầu mở cho mỗi dòng: lưu tiếp là gộp vào yêu cầu cũ
 * (tạo mới rồi sửa → vẫn là "tạo mới"; tạo mới rồi xoá → huỷ luôn yêu cầu).
 */
export async function submitChange(table: ChangeTable, op: ChangeOp, rowId: string, payload: Json, summary: string): Promise<void> {
  const key = table === 'site_content' ? Object.keys(payload).sort().join(',') : rowId;
  let open: Row | null = null;
  if (key) {
    const { data, error } = await client()
      .from('change_requests')
      .select('*')
      .eq('author_id', me.id)
      .eq('table_name', table)
      .eq('row_id', key)
      .neq('status', 'approved')
      .order('created_at', { ascending: false })
      .limit(1);
    if (error) fail(error);
    open = (data?.[0] as Row | undefined) ?? null;
  }

  if (open?.op === 'insert' && op === 'delete') {
    const { error } = await client().from('change_requests').delete().eq('id', open.id);
    if (error) fail(error);
    lastStagedAt = Date.now();
    return;
  }

  const merge = open && open.op !== 'delete' && op !== 'delete';
  const row = {
    table_name: table,
    op: merge ? open!.op : op,
    row_id: key,
    payload: merge ? { ...open!.payload, ...payload } : payload,
    before: open ? open.before : op === 'insert' && table !== 'site_content' ? null : await currentOf(table, rowId, payload),
    summary: summary.slice(0, 200),
    status: 'pending' as const,
    review_note: '',
    author_name: me.name,
  };
  const { error } = open
    ? await client().from('change_requests').update(row).eq('id', open.id)
    : await client().from('change_requests').insert(row);
  if (error) fail(error);
  lastStagedAt = Date.now();
}

// ---------- Đọc ----------
export async function listChanges(scope: 'open' | 'mine' | 'done'): Promise<ChangeRequest[]> {
  let q = client().from('change_requests').select('*');
  if (scope === 'open') q = q.eq('status', 'pending').order('created_at', { ascending: true });
  else if (scope === 'done') q = q.neq('status', 'pending').order('updated_at', { ascending: false }).limit(60);
  else q = q.eq('author_id', me.id).order('updated_at', { ascending: false }).limit(100);
  const { data, error } = await q;
  if (error) fail(error);
  return (data as Row[]).map(fromRow);
}

/** Số hiện ở menu: Trưởng ban — yêu cầu đang chờ; các ban — yêu cầu bị trả lại. */
export async function countChanges(): Promise<number> {
  if (!supabase || !me.id) return 0;
  const admin = me.role === 'admin';
  let q = supabase.from('change_requests').select('id', { count: 'exact', head: true });
  q = admin ? q.eq('status', 'pending') : q.eq('author_id', me.id).eq('status', 'returned');
  const { count, error } = await q;
  return error ? 0 : count ?? 0;
}

/** Yêu cầu chưa duyệt của chính mình cho 1 bảng (để mình thấy bản đang chờ khi mở lại). */
export async function myOpenChanges(table: ChangeTable): Promise<ChangeRequest[]> {
  if (!reviewMode()) return [];
  const { data, error } = await client()
    .from('change_requests')
    .select('*')
    .eq('author_id', me.id)
    .eq('table_name', table)
    .neq('status', 'approved')
    .order('created_at', { ascending: true });
  return error ? [] : (data as Row[]).map(fromRow); // chưa chạy 0017 → như chưa có gì
}

export { overlayRows } from './changeOverlay';

// ---------- Trưởng ban duyệt ----------
/** Các mục đã đổi so với lúc gửi (người khác sửa trong lúc chờ) — duyệt sẽ ghi đè lên. */
export async function changedSince(req: ChangeRequest): Promise<string[]> {
  if (req.op === 'insert' || req.op === 'send' || !req.before) return [];
  const now = (await currentOf(req.table, req.rowId, req.payload)) ?? {};
  const keys = req.op === 'delete' ? Object.keys(req.before) : Object.keys(req.payload);
  return keys.filter((k) => k !== 'updated_at' && JSON.stringify(now[k] ?? null) !== JSON.stringify(req.before![k] ?? null));
}

const filesOf = (table: ChangeTable, row: Json | null): string[] => {
  if (!row) return [];
  if (table === 'moments') return [row.path, row.thumb_path].filter(Boolean) as string[];
  if (table === 'posts') return ((row.images as { path?: string }[] | undefined) ?? []).map((i) => i.path ?? '').filter(Boolean);
  return [];
};

const writeChange = async (req: ChangeRequest): Promise<void> => {
  const { table, op, payload } = req;
  if (table === 'push') {
    await sendPushMessage(payload as unknown as PushMessageInput);
    return;
  }
  if (table === 'site_content') {
    const rows = Object.entries(payload).map(([key, value]) => ({ key, value, updated_by: req.authorName }));
    const { error } = await client().from('site_content').upsert(rows, { onConflict: 'key' });
    if (error) fail(error);
    return;
  }
  const pk = PK[table];
  if (op === 'insert') {
    const { error } = await client().from(table).upsert(payload); // upsert: duyệt 2 lần không tạo trùng
    if (error) fail(error);
  } else if (op === 'update') {
    const { data, error } = await client().from(table).update(payload).eq(pk, req.rowId).select(pk);
    if (error) fail(error);
    if (!data?.length) throw new Error('Mục này đã bị xoá nên không áp dụng được thay đổi.');
  } else if (op === 'delete') {
    const { error } = await client().from(table).delete().eq(pk, req.rowId);
    if (error) fail(error);
    // Dòng đã xoá thì file không còn dùng — file sót lại (nếu lỗi) để "dọn file mồ côi" xử lý.
    await deleteImages(filesOf(table, req.before)).catch(() => {});
    const audio = table === 'notes' ? (req.before?.audio_url as string | undefined) : undefined;
    if (audio) await deleteStoredUrl(audio).catch(() => {});
  }
};

/** Duyệt: ghi thay đổi vào web rồi đánh dấu đã duyệt (kèm nhận xét nếu có). */
export async function approveChange(req: ChangeRequest, note = ''): Promise<void> {
  await writeChange(req);
  const { error } = await client()
    .from('change_requests')
    .update({ status: 'approved', review_note: note.trim(), reviewed_by: me.name, reviewed_at: new Date().toISOString() })
    .eq('id', req.id);
  if (error) fail(error);
}

/** Trả lại cho ban điều chỉnh, kèm nhận xét. */
export async function returnChange(req: ChangeRequest, note: string): Promise<void> {
  const { error } = await client()
    .from('change_requests')
    .update({ status: 'returned', review_note: note.trim(), reviewed_by: me.name, reviewed_at: new Date().toISOString() })
    .eq('id', req.id);
  if (error) fail(error);
}

/** Người gửi rút yêu cầu (chưa duyệt). */
export async function cancelChange(id: string): Promise<void> {
  const { error } = await client().from('change_requests').delete().eq('id', id);
  if (error) fail(error);
}
