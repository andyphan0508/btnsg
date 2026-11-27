import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// Đường dẫn tương đối (không qua '@btnsg/shared') để Vite bundle + biên dịch TS khi nạp config.
import { SITE_SECTIONS } from '../../packages/shared/src/siteContent.ts'

const SITE_URL = 'https://btnsg.vercel.app'

/** Trang con → mục nội dung chứa pageTitle / pageLead của trang đó. */
const ROUTE_SECTIONS = {
  'gioi-thieu': 'about',
  'chu-de': 'themeYear',
  'sinh-hoat': 'activities',
  'muc-vu': 'ministryPage',
  'lien-he': 'contactPage',
  'tin-tuc': 'newsPage',
  'thu-vien': 'galleryPage',
  'bai-giang': 'sermonsPage',
  'video': 'videosPage',
}

const escapeHtml = (text) =>
  text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * Bot Facebook/Zalo/Google không chạy JS → mỗi trang con có một file HTML riêng (gioi-thieu.html…)
 * với tiêu đề, mô tả, og:* và canonical đúng trang đó; vercel.json bật cleanUrls để /gioi-thieu trỏ vào.
 * Lấy từ nội dung mặc định — sửa tiêu đề trong dashboard thì tab trình duyệt đổi ngay, thẻ chia sẻ đổi
 * ở lần build sau.
 */
const routeMetaPages = () => ({
  name: 'btnsg-route-meta',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    const html = bundle['index.html'].source
    const general = SITE_SECTIONS.find((s) => s.key === 'general').defaults
    for (const [route, key] of Object.entries(ROUTE_SECTIONS)) {
      const page = SITE_SECTIONS.find((s) => s.key === key).defaults
      const title = escapeHtml(`${page.pageTitle} — ${general.seoTitle}`)
      const description = escapeHtml(page.pageLead)
      const url = `${SITE_URL}/${route}`
      const source = html
        .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>\n    <link rel="canonical" href="${url}" />`)
        .replace(/(<meta\s+name="description"\s+content=")[^"]*/, `$1${description}`)
        .replace(/(<meta property="og:title" content=")[^"]*/, `$1${title}`)
        .replace(/(<meta\s+property="og:description"\s+content=")[^"]*/, `$1${description}`)
        .replace(/(<meta property="og:url" content=")[^"]*/, `$1${url}`)
      this.emitFile({ type: 'asset', fileName: `${route}.html`, source })
    }

    // Trang chủ: tải ảnh Hero (phần tử lớn nhất màn hình đầu) song song với JS thay vì chờ JS chạy.
    // Admin đổi ảnh Hero trong dashboard thì bản preload này thành thừa (~170KB) — vẫn đúng, chỉ tốn hơn.
    const heroImage = Object.keys(bundle).find((name) => /^assets\/background-[\w-]+\.webp$/.test(name))
    if (heroImage) {
      bundle['index.html'].source = html.replace(
        '</title>',
        `</title>\n    <link rel="preload" as="image" href="/${heroImage}" fetchpriority="high" />`,
      )
    }
  },
})

export default defineConfig({
  plugins: [react(), routeMetaPages()],
  // Chạy dev: /api/* lấy dữ liệu thật từ bản đang chạy (Vite không chạy được Serverless Function).
  server: { proxy: { '/api': { target: SITE_URL, changeOrigin: true } } },
  build: {
    rollupOptions: {
      output: {
        // Tách nhóm thư viện lớn để trình duyệt & Cloudflare CDN cache độc lập, giảm kích thước chunk khởi đầu.
        manualChunks: (id) => {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('react-dom') || id.includes('react-router') || /\/react\//.test(id)) return 'vendor-react'
          if (id.includes('gsap') || id.includes('@gsap') || id.includes('lenis')) return 'vendor-scroll'
          if (id.includes('motion') || id.includes('framer-motion')) return 'vendor-motion'
          if (id.includes('react-icons')) return 'vendor-icons'
          return 'vendor'
        },
      },
    },
  },
})
