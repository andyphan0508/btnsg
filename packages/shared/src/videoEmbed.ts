export type VideoPlatform = 'youtube' | 'vimeo' | 'facebook' | 'tiktok' | 'drive';

export interface ParsedVideoEmbed {
  platform: VideoPlatform;
  platformLabel: string;
  embedUrl: string;
  canonicalUrl: string;
  videoId?: string;
  thumbnailUrl?: string;
  aspect: '16/9' | '9/16';
}

const PLATFORM_LABELS: Record<VideoPlatform, string> = {
  youtube: 'YouTube',
  vimeo: 'Vimeo',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  drive: 'Google Drive',
};

function normalizeInputUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed;
  } catch {
    return null;
  }
}

function cleanVideoId(raw: string | null | undefined, maxLen = 40): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned.length >= 4 && cleaned.length <= maxLen ? cleaned : null;
}

/**
 * Parse a user-pasted video URL (YouTube, Vimeo, Facebook, TikTok, Google Drive)
 * into a safe, embeddable iframe URL and metadata.
 */
export function parseVideoEmbed(rawUrl: string): ParsedVideoEmbed | null {
  const parsed = normalizeInputUrl(rawUrl);
  if (!parsed) return null;

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const path = parsed.pathname;

  // 1. YouTube
  if (
    host === 'youtu.be' ||
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtube-nocookie.com'
  ) {
    let id: string | null = null;
    let isShort = false;

    if (host === 'youtu.be') {
      id = cleanVideoId(path.split('/').filter(Boolean)[0]);
    } else if (path.startsWith('/watch')) {
      id = cleanVideoId(parsed.searchParams.get('v'));
    } else if (path.startsWith('/embed/')) {
      id = cleanVideoId(path.split('/')[2]);
    } else if (path.startsWith('/shorts/')) {
      id = cleanVideoId(path.split('/')[2]);
      isShort = true;
    } else if (path.startsWith('/live/')) {
      id = cleanVideoId(path.split('/')[2]);
    }

    if (!id) return null;
    return {
      platform: 'youtube',
      platformLabel: PLATFORM_LABELS.youtube,
      videoId: id,
      embedUrl: `https://www.youtube.com/embed/${id}?rel=0`,
      canonicalUrl: `https://www.youtube.com/watch?v=${id}`,
      thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      aspect: isShort ? '9/16' : '16/9',
    };
  }

  // 2. Vimeo
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const segments = path.split('/').filter(Boolean);
    const candidate = segments[0] === 'video' ? segments[1] : segments[segments.length - 1];
    const id = candidate && /^\d{5,15}$/.test(candidate) ? candidate : null;
    if (!id) return null;
    return {
      platform: 'vimeo',
      platformLabel: PLATFORM_LABELS.vimeo,
      videoId: id,
      embedUrl: `https://player.vimeo.com/video/${id}`,
      canonicalUrl: `https://vimeo.com/${id}`,
      aspect: '16/9',
    };
  }

  // 3. Facebook Video / Reel
  if (
    host === 'facebook.com' ||
    host === 'm.facebook.com' ||
    host === 'web.facebook.com' ||
    host === 'fb.watch'
  ) {
    const isReel = path.includes('/reel/') || path.includes('/share/r/');
    if (path === '/plugins/video.php') {
      const innerHref = parsed.searchParams.get('href') || parsed.toString();
      return {
        platform: 'facebook',
        platformLabel: PLATFORM_LABELS.facebook,
        embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(innerHref)}&show_text=false&t=0`,
        canonicalUrl: innerHref,
        aspect: isReel ? '9/16' : '16/9',
      };
    }

    const canonical = parsed.toString();
    return {
      platform: 'facebook',
      platformLabel: PLATFORM_LABELS.facebook,
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(canonical)}&show_text=false&t=0`,
      canonicalUrl: canonical,
      aspect: isReel ? '9/16' : '16/9',
    };
  }

  // 4. TikTok
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    const match = path.match(/\/(?:video|embed\/v2)\/(\d{8,25})/);
    const id = match ? match[1] : null;
    if (!id) return null;
    return {
      platform: 'tiktok',
      platformLabel: PLATFORM_LABELS.tiktok,
      videoId: id,
      embedUrl: `https://www.tiktok.com/embed/v2/${id}`,
      canonicalUrl: parsed.toString(),
      aspect: '9/16',
    };
  }

  // 5. Google Drive
  if (host === 'drive.google.com') {
    const match = path.match(/\/file\/d\/([a-zA-Z0-9_-]{10,60})/);
    const id = match?.[1] || cleanVideoId(parsed.searchParams.get('id'), 60);
    if (!id) return null;
    return {
      platform: 'drive',
      platformLabel: PLATFORM_LABELS.drive,
      videoId: id,
      embedUrl: `https://drive.google.com/file/d/${id}/preview`,
      canonicalUrl: `https://drive.google.com/file/d/${id}/view`,
      aspect: '16/9',
    };
  }

  return null;
}

/**
 * Strict allowlist check for iframe src attributes inside rich HTML content.
 */
export function isTrustedVideoEmbedUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname;

    if ((host === 'www.youtube.com' || host === 'youtube.com' || host === 'www.youtube-nocookie.com') && path.startsWith('/embed/')) {
      return /^\/embed\/[a-zA-Z0-9_-]{4,20}/.test(path);
    }
    if (host === 'player.vimeo.com' && /^\/video\/\d{5,15}/.test(path)) {
      return true;
    }
    if ((host === 'www.facebook.com' || host === 'facebook.com') && path === '/plugins/video.php') {
      return Boolean(parsed.searchParams.get('href'));
    }
    if ((host === 'www.tiktok.com' || host === 'tiktok.com') && /^\/embed\/v2\/\d{8,25}/.test(path)) {
      return true;
    }
    if (host === 'drive.google.com' && /^\/file\/d\/[a-zA-Z0-9_-]{10,60}\/preview$/.test(path)) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function buildVideoIframeHtml(embed: ParsedVideoEmbed, title = 'Video nhúng'): string {
  const safeTitle = title.replace(/["<>]/g, '').trim() || 'Video nhúng';
  const aspectClass = embed.aspect === '9/16' ? 'rte-video-embed is-vertical' : 'rte-video-embed';
  return `<div class="${aspectClass}"><iframe src="${embed.embedUrl}" title="${safeTitle}" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div><p></p>`;
}
