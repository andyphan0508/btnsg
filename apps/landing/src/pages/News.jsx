import { t } from "../lib/i18n.js";
import { useEffect, useMemo, useState } from 'react'
import { PiMagnifyingGlass } from 'react-icons/pi'
import { stripHtmlToText } from '@btnsg/shared'
import PageHero from '../components/PageHero.jsx'
import NewsCard from '../components/NewsCard.jsx'
import NewsFeaturedCard from '../components/NewsFeaturedCard.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Pagination, { PAGE_SIZE, usePaged } from '../components/Pagination.jsx'
import { NewsSkeleton } from '../components/Skeleton.jsx'
import { fetchPosts, readNewsCache, subscribeWindowFocus } from '../lib/news.js'
import { content } from '../lib/siteContent.js'

export default function News({ category = 'tin-tuc' }) {
  const isDevotions = category === 'tinh-nguyen'
  const page = (isDevotions ? content.devotionsPage : content.newsPage) || {}
  // Vẽ ngay từ cache trình duyệt (nếu có), rồi fetch bản mới phía sau cập nhật đè.
  const [cachedPosts] = useState(() => readNewsCache(`list:${category}`))
  const [posts, setPosts] = useState(cachedPosts || [])
  const [isLoadingPosts, setIsLoadingPosts] = useState(!cachedPosts)
  const [postsError, setPostsError] = useState(null)
  const [search, setSearch] = useState('')

  // silent = làm mới ngầm (đã có bài trên màn hình): lỗi lẻ tẻ không cần làm phiền người xem.
  const loadPosts = async (silent) => {
    try {
      const data = await fetchPosts(category, silent)
      setPosts(data)
      setPostsError(null)
    } catch (error) {
      if (!silent) setPostsError(error.message || t('Không tải được tin tức.'))
    } finally {
      setIsLoadingPosts(false)
    }
  }

  useEffect(() => {
    loadPosts(Boolean(cachedPosts))
    // Mỗi lần focus lại tab → làm mới danh sách ngầm.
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

  // Trang 1: 1 bài lớn + 4 bài nhỏ; từ trang 2: lưới 4×2.
  const { page: pageNo, total, pageItems, setPage } = usePaged(filteredPosts, { first: 5, size: PAGE_SIZE, resetKey: search.trim() })
  const [featuredPost, ...otherPosts] = pageNo === 1 ? pageItems : [null, ...pageItems]
  const ready = !isLoadingPosts && !postsError

  const onRetry = () => {
    setIsLoadingPosts(true)
    setPostsError(null)
    loadPosts(false)
  }

  return (
    <>
      <PageHero
        title={page.pageTitle}
        lead={page.pageLead}
        image={page.pageImage}
        theme={page.pageHeroTheme}
      />
      <main className="section section-tight">
        <div className="wrap">
          {isLoadingPosts && <NewsSkeleton />}
          {postsError && (
            <EmptyState
              icon="error"
              variant="error"
              eyebrow={t('Không thể kết nối')}
              title={t('Chưa tải được tin tức')}
              description={postsError}
              action={{ label: t('Thử lại'), onClick: onRetry, icon: 'retry' }}
              secondaryAction={{ label: t('Về trang chủ'), to: '/' }}
            />
          )}
          {ready && posts.length === 0 && (
            <EmptyState
              icon="news"
              eyebrow={isDevotions ? t('Tĩnh nguyện') : t('Tin tức & bài viết')}
              title={isDevotions ? t('Chưa có bài tĩnh nguyện nào được đăng tải') : t('Chưa có bài viết nào được đăng tải')}
              description={
                isDevotions
                  ? t('Những đoạn Kinh Thánh và suy ngẫm mới sẽ sớm được chia sẻ tại đây.')
                  : t('Các thông báo mới nhất và bài viết về hoạt động của Ban Thanh Niên sẽ sớm được chia sẻ tại đây.')
              }
              action={{ label: t('Xem lịch sinh hoạt'), to: '/sinh-hoat', icon: 'arrow' }}
              secondaryAction={{ label: t('Về trang chủ'), to: '/' }}
            />
          )}

          {ready && posts.length > 0 && (
            <div className="video-filter-bar news-toolbar" id="news-list-top">
              <span className="cell-muted" style={{ fontSize: '0.9rem' }}>
                {search.trim()
                  ? t('{count} bài viết cho "{query}"', { count: filteredPosts.length, query: search.trim() })
                  : t('{count} bài viết', { count: filteredPosts.length })}
                {total > 1 && ` · ${t('Trang {page}/{total}', { page: pageNo, total })}`}
              </span>
              <label className="news-search-wrap">
                <PiMagnifyingGlass size={16} aria-hidden="true" />
                <input
                  type="search"
                  className="news-search-input"
                  placeholder={t('Tìm kiếm bài chia sẻ…')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
            </div>
          )}

          {ready && posts.length > 0 && filteredPosts.length === 0 && (
            <EmptyState
              icon="news"
              eyebrow={t('Tìm kiếm')}
              title={t('Không tìm thấy bài viết phù hợp')}
              description={t('Thử nhập từ khóa ngắn hơn hoặc xóa ô tìm kiếm để xem toàn bộ bài viết.')}
              action={{ label: t('Xóa tìm kiếm'), onClick: () => setSearch(''), icon: 'retry' }}
            />
          )}

          {ready && featuredPost && <NewsFeaturedCard post={featuredPost} />}

          {ready && otherPosts.length > 0 && (
            <div className="news-grid news-grid-4">
              {otherPosts.map((post, i) => (
                <NewsCard key={post.id} post={post} index={i} />
              ))}
            </div>
          )}

          {ready && <Pagination page={pageNo} total={total} onChange={setPage} scrollTo="news-list-top" />}
        </div>
      </main>
    </>
  )
}
