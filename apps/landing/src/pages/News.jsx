import { useEffect, useMemo, useState } from 'react'
import { PiMagnifyingGlass } from 'react-icons/pi'
import { stripHtmlToText } from '@btnsg/shared'
import PageHero from '../components/PageHero.jsx'
import NewsCard from '../components/NewsCard.jsx'
import NewsFeaturedCard from '../components/NewsFeaturedCard.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { NewsSkeleton } from '../components/Skeleton.jsx'
import { fetchPosts, readNewsCache, subscribeWindowFocus } from '../lib/news.js'
import { content } from '../lib/siteContent.js'

export default function News() {
  // Vẽ ngay từ cache trình duyệt (nếu có), rồi fetch bản mới phía sau cập nhật đè.
  const cachedPosts = readNewsCache('list')
  const [posts, setPosts] = useState(cachedPosts || [])
  const [isLoadingPosts, setIsLoadingPosts] = useState(!cachedPosts)
  const [postsError, setPostsError] = useState(null)
  const [search, setSearch] = useState('')

  // silent = làm mới ngầm (đã có bài trên màn hình): lỗi lẻ tẻ không cần làm phiền người xem.
  const loadPosts = async (silent) => {
    try {
      const data = await fetchPosts()
      setPosts(data)
      setPostsError(null)
    } catch (error) {
      if (!silent) setPostsError(error.message || 'Không tải được tin tức.')
    } finally {
      setIsLoadingPosts(false)
    }
  }

  useEffect(() => {
    loadPosts(Boolean(cachedPosts))
    // Mỗi lần focus lại tab → gọi Apps Script làm mới danh sách ngầm.
    return subscribeWindowFocus(() => loadPosts(true))
  }, [])

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return posts
    return posts.filter((p) => {
      const text = `${p.title || ''} ${stripHtmlToText(p.description || '')}`.toLowerCase()
      return text.includes(q)
    })
  }, [posts, search])

  const [featuredPost, ...otherPosts] = filteredPosts
  const ready = !isLoadingPosts && !postsError

  const onRetry = () => {
    setIsLoadingPosts(true)
    setPostsError(null)
    loadPosts(false)
  }

  return (
    <>
      <PageHero
        title={content.newsPage.pageTitle}
        lead={content.newsPage.pageLead}
        image={content.newsPage.pageImage}
        theme={content.newsPage.pageHeroTheme}
      />
      <main className="section section-tight">
        <div className="wrap">
          {isLoadingPosts && <NewsSkeleton />}
          {postsError && (
            <EmptyState
              icon="error"
              variant="error"
              eyebrow="Không thể kết nối"
              title="Chưa tải được tin tức"
              description={postsError}
              action={{ label: 'Thử lại', onClick: onRetry, icon: 'retry' }}
              secondaryAction={{ label: 'Về trang chủ', to: '/' }}
            />
          )}
          {ready && posts.length === 0 && (
            <EmptyState
              icon="news"
              eyebrow="Tin tức & bài viết"
              title="Chưa có bài viết nào được đăng tải"
              description="Các thông báo mới nhất và bài viết về hoạt động của Ban Thanh Niên sẽ sớm được chia sẻ tại đây."
              action={{ label: 'Xem lịch sinh hoạt', to: '/sinh-hoat', icon: 'arrow' }}
              secondaryAction={{ label: 'Về trang chủ', to: '/' }}
            />
          )}

          {ready && posts.length > 0 && (
            <div className="video-filter-bar" style={{ marginBottom: '1.5rem' }}>
              <span className="cell-muted" style={{ fontSize: '0.9rem' }}>
                {filteredPosts.length} bài viết{search.trim() ? ` cho "${search.trim()}"` : ''}
              </span>
              <label className="news-search-wrap">
                <PiMagnifyingGlass size={16} aria-hidden="true" />
                <input
                  type="search"
                  className="news-search-input"
                  placeholder="Tìm kiếm bài chia sẻ…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
            </div>
          )}

          {ready && posts.length > 0 && filteredPosts.length === 0 && (
            <EmptyState
              icon="news"
              eyebrow="Tìm kiếm"
              title="Không tìm thấy bài viết phù hợp"
              description="Thử nhập từ khóa ngắn hơn hoặc xóa ô tìm kiếm để xem toàn bộ bài viết."
              action={{ label: 'Xóa tìm kiếm', onClick: () => setSearch(''), icon: 'retry' }}
            />
          )}

          {ready && featuredPost && <NewsFeaturedCard post={featuredPost} />}

          {ready && otherPosts.length > 0 && (
            <div className="news-grid">
              {otherPosts.map((post, i) => (
                <NewsCard key={post.id} post={post} index={i} />
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  )
}
