// Đăng bài Tin tức lên Supabase (bảng posts — supabase/migrations/0009_posts.sql).
// Ảnh trong bài đã nén sẵn ở trình duyệt, lưu trong kho ảnh (lib/images.ts) ở thư mục posts/<id bài>/.
// Landing đọc qua /api/library?t=posts. Bài cũ trên Google Drive được nhập một lần bằng importDrivePosts.

import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { deleteImages, imageUrl, uploadImage } from '../lib/images';
import { LANDING_URL } from './siteContentApi';
import { compressImage, type CompressedImage } from '../utils/imageCompress';

export type PostCategory = 'tin-tuc' | 'tinh-nguyen';

export const POST_CATEGORY_LABEL: Record<PostCategory, string> = { 'tin-tuc': 'Tin tức', 'tinh-nguyen': 'Tĩnh nguyện' };

/** Đường dẫn bài trên web theo chuyên mục. */
export const postPath = (post: { id: string; category: PostCategory }): string => `/${post.category}/${post.id}`;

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
});

const BASE_COLS = 'id,title,date,description,cover,published';
const NEW_COLS = 'category,tags,scripture';
// Chưa chạy migration 0012 thì Supabase báo lỗi nhắc tên các cột mới → đọc/ghi lại không có chúng.
const missingNewCols = (error: { message: string } | null): boolean => !!error && /category|tags|scripture/.test(error.message);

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
    let { data, error } = await query(`${BASE_COLS},${NEW_COLS}`);
    if (missingNewCols(error)) ({ data, error } = await query(BASE_COLS));
    if (error) throw new Error(error.message);
    return (data as unknown as PostRow[]).map(toMeta);
  },

  fetchPost: async (postId: string): Promise<NewsPostFull> => {
    const query = (cols: string) => client().from('posts').select(cols).eq('id', postId).single();
    let { data, error } = await query(`${BASE_COLS},${NEW_COLS},content,images`);
    if (missingNewCols(error)) ({ data, error } = await query(`${BASE_COLS},content,images`));
    if (error) throw new Error(error.message);
    const row = data as unknown as PostRow;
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

    onProgress(postId ? 'Đang cập nhật bài viết…' : 'Đang đăng bài viết…');
    let { error } = await client()
      .from('posts')
      .upsert({ ...row, category: input.category, tags: input.tags, scripture: input.scripture.trim() });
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

  /** Nhập một lần bài cũ từ Google Drive (landing /api/feed?src=news). Bài đã có (cùng tiêu đề + ngày) thì bỏ qua. */
  importDrivePosts: async (
    onProgress: (message: string) => void,
  ): Promise<{ imported: number; skipped: number; failed: string[] }> => {
    const getJson = async (query: string) => {
      const response = await fetch(`${LANDING_URL}/api/feed?src=news${query}`);
      if (!response.ok) throw new Error(`Không đọc được bài cũ (HTTP ${response.status})`);
      return response.json();
    };
    const legacy: LegacyPost[] = (await getJson('')).posts ?? [];
    const have = new Set((await newsApi.fetchPosts()).map((post) => legacyKey(post.title, post.date)));
    const result = { imported: 0, skipped: 0, failed: [] as string[] };

    for (const [index, item] of legacy.entries()) {
      if (have.has(legacyKey(item.title, item.date))) {
        result.skipped += 1;
        continue;
      }
      try {
        onProgress(`Bài ${index + 1}/${legacy.length}: ${item.title}`);
        const raw = await getJson(`&post=${encodeURIComponent(item.id)}`);
        const post: LegacyPost = raw.post ?? raw;
        const compressed: CompressedImage[] = [];
        let cover = '';
        for (const image of post.images ?? []) {
          const response = await fetch(`https://lh3.googleusercontent.com/d/${image.id}=w1600`);
          if (!response.ok) throw new Error(`Không tải được ảnh "${image.name}"`);
          const name = /\.[a-z0-9]+$/i.test(image.name) ? image.name : `${image.name}.jpg`;
          const done = await compressImage(new File([await response.blob()], name, { type: 'image/jpeg' }));
          compressed.push(done);
          if (image.id === post.cover) cover = done.name;
        }
        if (!cover) cover = compressed[0]?.name ?? '';
        await newsApi.savePost(
          null,
          {
            title: item.title,
            date: item.date ?? post.date ?? '',
            description: cleanLegacyText(post.description ?? item.description),
            markdown: cleanLegacyText(post.content),
            cover,
            published: true,
            category: 'tin-tuc',
            tags: [],
            scripture: '',
          },
          compressed,
          [],
          onProgress,
        );
        result.imported += 1;
      } catch {
        result.failed.push(item.title);
      }
    }
    return result;
  },

  deletePost: async (postId: string): Promise<void> => {
    const { images } = await newsApi.fetchPost(postId);
    const { error } = await client().from('posts').delete().eq('id', postId);
    if (error) throw new Error(error.message);
    // Bài đã xoá thì ảnh không còn hiện ở đâu — file sót lại (nếu lỗi) chỉ tốn dung lượng.
    await deleteImages(images.map((image) => image.path));
  },
};
