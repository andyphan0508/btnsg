// Đăng bài Tin tức lên Supabase (bảng posts — supabase/migrations/0009_posts.sql).
// Ảnh trong bài đã nén sẵn ở trình duyệt, lưu trong kho ảnh (lib/images.ts) ở thư mục posts/<id bài>/.
// Landing đọc qua /api/library?t=posts.

import { slugify } from '@btnsg/shared';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { deleteImages, imageUrl, uploadImage } from '../lib/images';
import { LANDING_URL } from './siteContentApi';
import { currentUserId, myOpenChanges, overlayRows, reviewMode, submitChange } from './changeRequests';
import { compressImage, type CompressedImage } from '../utils/imageCompress';

export type PostCategory = 'tin-tuc' | 'tinh-nguyen';

export const POST_CATEGORY_LABEL: Record<PostCategory, string> = { 'tin-tuc': 'Tin tức', 'tinh-nguyen': 'Tĩnh nguyện' };

/** Đường dẫn bài trên web theo chuyên mục. */
/** Đường dẫn công khai: /tinh-nguyen/<tiêu-đề-không-dấu> (link cũ dạng id vẫn mở được và tự chuyển). */
export const postPath = (post: { id: string; title: string; category: PostCategory }): string =>
  `/${post.category}/${slugify(post.title) || post.id}`;

export type NewsPostMeta = {
  id: string;
  title: string;
  date: string;
  description: string;
  /** Link ảnh bìa ('' nếu không có). */
  cover: string;
  published: boolean;
  category: PostCategory;
  tags: string[];
  /** Câu Kinh Thánh (Tĩnh nguyện), '' nếu không có. */
  scripture: string;
  /** Bản sửa của mình đang chờ Trưởng ban duyệt (hàng chờ duyệt — migration 0017). */
  pending: boolean;
  /** Lý do bị trả lại ('' nếu không). */
  reviewNote: string;
  authorName: string;
  authorId: string;
};

/** Ảnh đã nằm trên Storage: id = link công khai (dùng thẳng làm src). */
export type NewsImage = {
  id: string;
  name: string;
  path: string;
};

export type NewsPostFull = NewsPostMeta & {
  content: string;
  images: NewsImage[];
};

export type NewsPostInput = {
  title: string;
  date: string;
  description: string;
  markdown: string;
  /** Tên ảnh được chọn làm bìa (ảnh mới hoặc ảnh đã có), '' = không bìa, hoặc URL trực tiếp. */
  cover: string;
  published?: boolean;
  category: PostCategory;
  tags: string[];
  scripture: string;
  /** Ghi tên người viết — chỉ khi tạo bài mới. */
  authorName?: string;
};

type StoredImage = { name: string; url: string; path: string; previewUrl?: string };

type PostRow = {
  id: string;
  title: string;
  date: string | null;
  description: string;
  cover: string;
  published?: boolean | null;
  category?: PostCategory | null;
  tags?: string[] | null;
  scripture?: string | null;
  pending?: boolean | null;
  review_note?: string | null;
  author_name?: string | null;
  author_id?: string | null;
  content?: string;
  images?: StoredImage[];
};

const client = () => {
  if (!supabase) throw new Error('Supabase chưa được cấu hình');
  return supabase;
};

const toMeta = (row: PostRow): NewsPostMeta => ({
  id: row.id,
  title: row.title,
  date: row.date ?? '',
  description: row.description,
  cover: row.cover,
  published: row.published ?? true,
  category: row.category ?? 'tin-tuc',
  tags: row.tags ?? [],
  scripture: row.scripture ?? '',
  pending: row.pending ?? false,
  reviewNote: row.review_note ?? '',
  authorName: row.author_name ?? '',
  authorId: row.author_id ?? '',
});

const BASE_COLS = 'id,title,date,description,cover,published';
const NEW_COLS = 'category,tags,scripture';
const REVIEW_COLS = 'pending,review_note,author_name,author_id';
// Chưa chạy migration 0012 / 0016 thì Supabase báo lỗi nhắc tên các cột mới → đọc/ghi lại không có chúng.
const missingNewCols = (error: { message: string } | null): boolean => !!error && /category|tags|scripture/.test(error.message);
const missingReviewCols = (error: { message: string } | null): boolean =>
  !!error && /pending|review_note|author_/.test(error.message);

/** Đọc với bộ cột mới nhất, thiếu cột (chưa chạy migration) thì lùi dần. */
const selectCols = async <T>(run: (cols: string) => PromiseLike<{ data: T | null; error: { message: string } | null }>, extra = '') => {
  let res = await run(`${BASE_COLS},${NEW_COLS},${REVIEW_COLS}${extra}`);
  if (missingReviewCols(res.error)) res = await run(`${BASE_COLS},${NEW_COLS}${extra}`);
  if (missingNewCols(res.error)) res = await run(`${BASE_COLS}${extra}`);
  return res;
};

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Đổi ảnh cục bộ (Markdown `](ten-anh.webp)` hoặc HTML `<img src="blob:..." data-img-name="ten-anh.webp">`)
 * thành link Storage công khai của ảnh đó sau khi upload.
 */
const linkImages = (content: string, images: StoredImage[]): string => {
  let out = content;
  for (const image of images) {
    out = out.replace(new RegExp(`\\]\\(${escapeRegExp(image.name)}\\)`, 'g'), `](${image.url})`);
    if (image.previewUrl) {
      out = out.split(image.previewUrl).join(image.url);
    }
    const nameAttrPattern = new RegExp(
      `(<img\\b[^>]*\\bsrc=)(["'])[^"']*\\2([^>]*\\bdata-img-name=(["'])${escapeRegExp(image.name)}\\4)`,
      'gi',
    );
    out = out.replace(nameAttrPattern, `$1"${image.url}"$3`);
  }
  return out;
};

type LegacyPost = { id: string; title: string; date?: string; description?: string; cover?: string; content?: string; images?: { id: string; name: string }[] };

// Google Doc xuất nhầm ra PDF → nội dung là byte PDF, bỏ đi.
const cleanLegacyText = (text?: string): string => (!text || text.startsWith('%PDF') ? '' : text.replace(/\r\n?/g, '\n'));
const legacyKey = (title: string, date: string | null | undefined): string => `${title.trim()}|${date ?? ''}`;

export const newsApi = {
  isConfigured: (): boolean => isSupabaseConfigured,

  fetchPosts: async (): Promise<NewsPostMeta[]> => {
    const query = (cols: string) =>
      client()
        .from('posts')
        .select(cols)
        .order('date', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });
    const [{ data, error }, mine] = await Promise.all([selectCols(query), myOpenChanges('posts')]);
    if (error) throw new Error(error.message);
    return overlayRows(data as unknown as PostRow[], mine).map(toMeta);
  },

  fetchPost: async (postId: string): Promise<NewsPostFull> => {
    // Bài mình mới gửi (chưa duyệt) chưa có trong bảng — đọc từ yêu cầu.
    const mine = (await myOpenChanges('posts')).filter((c) => c.rowId === postId);
    const query = (cols: string) => client().from('posts').select(cols).eq('id', postId).maybeSingle();
    const { data, error } = await selectCols(query, ',content,images');
    if (error) throw new Error(error.message);
    const [row] = overlayRows(data ? [data as unknown as PostRow] : [], mine);
    if (!row) throw new Error('Không tìm thấy bài viết.');
    return {
      ...toMeta(row),
      content: row.content ?? '',
      images: (row.images ?? []).map((image) => ({ id: image.url, name: image.name, path: image.path })),
    };
  },

  /** Nén và upload nhanh một ảnh chèn trực tiếp trong trình soạn thảo Rich Text. */
  uploadInlineImage: async (postId: string, file: File): Promise<NewsImage> => {
    const compressed = await compressImage(file);
    const extension = compressed.blob.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `posts/${postId}/${crypto.randomUUID()}.${extension}`;
    await uploadImage(path, compressed.blob);
    return { id: imageUrl(path), name: compressed.name, path };
  },

  /**
   * Tạo hoặc cập nhật bài: upload ảnh mới → thay tên/blob ảnh trong nội dung bằng link → ghi 1 dòng.
   * Ghi dòng lỗi thì xoá các ảnh vừa upload để không tốn dung lượng vô ích.
   */
  savePost: async (
    postId: string | null,
    input: NewsPostInput,
    newImages: CompressedImage[],
    existingImages: NewsImage[],
    onProgress: (message: string) => void,
    forcedId?: string,
  ): Promise<string> => {
    const id = postId ?? forcedId ?? crypto.randomUUID();
    const uploaded: StoredImage[] = [];

    for (const [index, image] of newImages.entries()) {
      onProgress(`Đang tải ảnh ${index + 1}/${newImages.length}: ${image.name}…`);
      const extension = image.blob.type === 'image/webp' ? 'webp' : 'jpg';
      const path = `posts/${id}/${crypto.randomUUID()}.${extension}`;
      try {
        await uploadImage(path, image.blob);
      } catch (error) {
        await deleteImages(uploaded.map((u) => u.path));
        throw new Error(`Không tải được ảnh "${image.name}": ${error instanceof Error ? error.message : error}`);
      }
      uploaded.push({ name: image.name, path, url: imageUrl(path), previewUrl: image.previewUrl });
    }

    const images: StoredImage[] = [
      ...existingImages.map((image) => ({ name: image.name, url: image.id, path: image.path })),
      ...uploaded,
    ];
    const cleanImages = images.map(({ name, url, path }) => ({ name, url, path }));
    const resolvedCover = /^https?:\/\//i.test(input.cover)
      ? input.cover
      : images.find((image) => image.name === input.cover)?.url ?? '';

    const row = {
      id,
      title: input.title,
      date: input.date || null,
      description: input.description,
      content: linkImages(input.markdown, images),
      cover: resolvedCover,
      images: cleanImages,
      published: input.published ?? true,
    };

    const author = !postId ? { author_id: currentUserId() || undefined, author_name: input.authorName ?? '' } : {};
    const extra = { category: input.category, tags: input.tags, scripture: input.scripture.trim() };

    if (reviewMode()) {
      onProgress('Đang gửi Trưởng ban duyệt…');
      try {
        await submitChange('posts', postId ? 'update' : 'insert', id, { ...row, ...extra, ...author }, input.title);
      } catch (error) {
        await deleteImages(uploaded.map((u) => u.path));
        throw error;
      }
      return id;
    }

    onProgress(postId ? 'Đang cập nhật bài viết…' : 'Đang đăng bài viết…');
    let { error } = await client()
      .from('posts')
      .upsert({ ...row, ...extra, ...author });
    if (missingReviewCols(error)) ({ error } = await client().from('posts').upsert({ ...row, ...extra }));
    if (missingNewCols(error)) {
      if (input.category === 'tinh-nguyen') {
        await deleteImages(uploaded.map((u) => u.path));
        throw new Error('Cần chạy migration 0012 trong Supabase trước khi đăng Tĩnh nguyện.');
      }
      ({ error } = await client().from('posts').upsert(row));
    }
    if (error) {
      await deleteImages(uploaded.map((u) => u.path));
      throw new Error(error.message);
    }
    return id;
  },

  deletePost: async (postId: string): Promise<void> => {
    const { images, title } = await newsApi.fetchPost(postId);
    // Các ban: yêu cầu xoá chờ duyệt — ảnh còn giữ tới khi Trưởng ban duyệt.
    if (reviewMode()) return submitChange('posts', 'delete', postId, {}, title);
    const { error } = await client().from('posts').delete().eq('id', postId);
    if (error) throw new Error(error.message);
    // Bài đã xoá thì ảnh không còn hiện ở đâu — file sót lại (nếu lỗi) chỉ tốn dung lượng.
    await deleteImages(images.map((image) => image.path));
  },
};
