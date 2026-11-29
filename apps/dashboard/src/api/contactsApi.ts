// Hộp thư liên hệ 2 chiều (migration 0013). Khách nhắn từ web, Ban trả lời ở dashboard.
import { supabase } from '../lib/supabase';

export type ThreadStatus = 'moi' | 'dang-xu-ly' | 'xong';

export type ContactThread = {
  id: string;
  name: string;
  contact: string;
  status: ThreadStatus;
  unreadAdmin: boolean;
  lastMessageAt: string;
  createdAt: string;
};

export type ContactMessage = {
  id: string;
  threadId: string;
  sender: 'visitor' | 'admin';
  body: string;
  author: string;
  createdAt: string;
};

/** Migration 0013 chưa chạy: bảng chưa tồn tại. */
export class ContactsNotEnabledError extends Error {
  constructor() {
    super('contacts-not-enabled');
  }
}

const client = () => {
  if (!supabase) throw new Error('Supabase chưa được cấu hình');
  return supabase;
};

const check = (error: { code?: string; message?: string; status?: number } | null): void => {
  if (!error) return;
  const status = (error as { status?: number }).status;
  if (error.code === 'PGRST205' || error.code === '42P01' || status === 404) throw new ContactsNotEnabledError();
  throw new Error(error.message ?? 'Lỗi không xác định');
};

type ThreadRow = {
  id: string;
  name: string;
  contact: string;
  status: ThreadStatus;
  unread_admin: boolean;
  last_message_at: string;
  created_at: string;
};

const COLS = 'id, name, contact, status, unread_admin, last_message_at, created_at';

export const contactsApi = {
  async listThreads(): Promise<ContactThread[]> {
    const { data, error } = await client()
      .from('contact_threads')
      .select(COLS)
      .order('last_message_at', { ascending: false })
      .limit(200);
    check(error);
    return ((data ?? []) as ThreadRow[]).map((r) => ({
      id: r.id,
      name: r.name,
      contact: r.contact,
      status: r.status,
      unreadAdmin: r.unread_admin,
      lastMessageAt: r.last_message_at,
      createdAt: r.created_at,
    }));
  },

  async getMessages(threadId: string): Promise<ContactMessage[]> {
    const { data, error } = await client()
      .from('contact_messages')
      .select('id, thread_id, sender, body, author, created_at')
      .eq('thread_id', threadId)
      .order('created_at', { ascending: true });
    check(error);
    return (data ?? []).map((r) => ({
      id: r.id,
      threadId: r.thread_id,
      sender: r.sender,
      body: r.body,
      author: r.author,
      createdAt: r.created_at,
    }));
  },

  async reply(threadId: string, body: string, author: string): Promise<void> {
    const { error } = await client()
      .from('contact_messages')
      .insert({ thread_id: threadId, sender: 'admin', body, author });
    check(error);
  },

  async setStatus(threadId: string, status: ThreadStatus): Promise<void> {
    const { error } = await client().from('contact_threads').update({ status }).eq('id', threadId);
    check(error);
  },

  async markRead(threadId: string): Promise<void> {
    const { error } = await client().from('contact_threads').update({ unread_admin: false }).eq('id', threadId);
    check(error);
  },

  async deleteThread(threadId: string): Promise<void> {
    const { error } = await client().from('contact_threads').delete().eq('id', threadId);
    check(error);
  },
};
