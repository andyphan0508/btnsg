export interface SharePayload {
  url: string;
  title?: string;
  description?: string;
}

export interface ShareLinks {
  facebook: string;
  telegram: string;
  x: string;
  threads: string;
  email: string;
  zaloWeb: string;
}

export function formatShareText(payload: SharePayload): string {
  const parts = [payload.title?.trim(), payload.description?.trim(), payload.url.trim()].filter(Boolean);
  return parts.join('\n\n');
}

export function buildShareLinks(payload: SharePayload): ShareLinks {
  const cleanUrl = payload.url.trim();
  const title = (payload.title || '').trim();
  const description = (payload.description || '').trim();
  const headline = title || description || 'Ban Thanh Niên HTTL Sài Gòn';

  const encUrl = encodeURIComponent(cleanUrl);
  const encHeadline = encodeURIComponent(headline);
  const encThreads = encodeURIComponent(title ? `${title}\n${cleanUrl}` : cleanUrl);
  const emailBody = [headline, description && description !== headline ? description : '', cleanUrl]
    .filter(Boolean)
    .join('\n\n');

  return {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encUrl}`,
    telegram: `https://t.me/share/url?url=${encUrl}&text=${encHeadline}`,
    x: `https://twitter.com/intent/tweet?url=${encUrl}&text=${encHeadline}`,
    threads: `https://www.threads.net/intent/post?text=${encThreads}`,
    email: `mailto:?subject=${encHeadline}&body=${encodeURIComponent(emailBody)}`,
    zaloWeb: 'https://chat.zalo.me/',
  };
}
