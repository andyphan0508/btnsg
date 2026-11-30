import { isHtmlContent, sanitizeRichHtml } from '@btnsg/shared'
import { parseMarkdown } from '../lib/markdown.js'

/**
 * Màu chữ / màu nền trong bài (chọn trong trình soạn thảo hoặc dán từ Word, Google Docs) được soạn cho nền sáng.
 * Đổi sang biến CSS (--rc, --rbg) để CSS quyết định theo giao diện: nền sáng giữ nguyên màu, nền tối thì làm
 * sáng chữ / làm tối nền nhưng giữ sắc màu (xem .rich-content trong index.css).
 */
const withThemeColors = (html) =>
  html.replace(/style="([^"]*)"/g, (_, style) =>
    `style="${style.replace(/(^|;\s*)background-color:/g, '$1--rbg:').replace(/(^|;\s*)color:/g, '$1--rc:')}"`,
  )

/**
 * Render nội dung bài viết / bài giảng (hỗ trợ cả Rich Text HTML kiểu WordPress lẫn Markdown cũ).
 * coverId: ảnh bìa đã hiện trên đầu bài — gặp lại trong nội dung Markdown thì bỏ qua, tránh trùng.
 */
export default function Markdown({ content, coverId = '' }) {
  if (isHtmlContent(content || '')) {
    const html = withThemeColors(sanitizeRichHtml(content || ''))
    return <div className="news-content rich-content" dangerouslySetInnerHTML={{ __html: html }} />
  }

  const blocks = parseMarkdown(content)

  // Chỉ nhận ảnh có link đầy đủ (ảnh trong bài đã được dashboard đổi sang link kho ảnh).
  const resolveImageSrc = (src) => (/^https?:\/\//.test(src) ? src : '')

  const renderSpan = (span, key) => {
    if (span.type === 'bold') return <strong key={key}>{span.text}</strong>
    if (span.type === 'italic') return <em key={key}>{span.text}</em>
    if (span.type === 'code') return <code key={key}>{span.text}</code>
    if (span.type === 'link') {
      return (
        <a key={key} href={span.href} target="_blank" rel="noopener noreferrer">
          {span.text}
        </a>
      )
    }
    if (span.type === 'image') {
      const src = resolveImageSrc(span.src)
      if (!src) return null
      return <img key={key} className="news-inline-img" src={src} alt={span.alt} loading="lazy" />
    }
    return span.text
  }

  const renderSpans = (spans) => spans.map(renderSpan)

  const renderBlock = (block, key) => {
    if (block.type === 'heading') {
      const Tag = `h${block.level + 1}` // # trong bài → h2 (h1 dành cho tiêu đề bài viết)
      return <Tag key={key}>{renderSpans(block.spans)}</Tag>
    }
    if (block.type === 'quote') return <blockquote key={key}>{renderSpans(block.spans)}</blockquote>
    if (block.type === 'hr') return <hr key={key} />
    if (block.type === 'code') {
      return (
        <pre key={key}>
          <code>{block.text}</code>
        </pre>
      )
    }
    if (block.type === 'list') {
      const Tag = block.ordered ? 'ol' : 'ul'
      return (
        <Tag key={key}>
          {block.items.map((item, i) => (
            <li key={i}>{renderSpans(item)}</li>
          ))}
        </Tag>
      )
    }
    if (block.type === 'image') {
      if (coverId && block.src === coverId) return null
      const src = resolveImageSrc(block.src)
      if (!src) return null
      return (
        <figure key={key} className="news-figure">
          <img src={src} alt={block.alt} loading="lazy" decoding="async" />
          {block.alt && <figcaption>{block.alt}</figcaption>}
        </figure>
      )
    }
    return <p key={key}>{renderSpans(block.spans)}</p>
  }

  return <div className="news-content">{blocks.map(renderBlock)}</div>
}
