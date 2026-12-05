import { useEffect, useRef, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { API_URL } from "../config";
import { useBackend } from '../BackendContext'
import './Dashboard.css'
import FacebookEmbed from './FacebookEmbed'
import Navbar from '../components/Navbar'
import SkeletonLoader from '../components/SkeletonLoader'
import BlogSection from '../components/BlogSection'
import SubmissionModal from '../components/SubmissionModal'

const isYouTubeUrl = (url) => {
  return url?.includes('youtube.com') || url?.includes('youtu.be')
}

const getYouTubeEmbedUrl = (url) => {
  if (url.includes('youtu.be/')) {
    const id = url.split('youtu.be/')[1].split('?')[0]
    return `https://www.youtube.com/embed/${id}`
  }

  if (url.includes('youtube.com/watch?v=')) {
    const id = new URL(url).searchParams.get('v')
    return `https://www.youtube.com/embed/${id}`
  }

  return url
}

const isGoogleDriveUrl = (url) => {
  return url?.includes('drive.google.com')
}

const getGoogleDrivePreviewUrl = (url) => {
  const match = url.match(/\/d\/([^/]+)/)

  if (match) {
    return `https://drive.google.com/file/d/${match[1]}/preview`
  }

  return url
}

const isFacebookUrl = (url) => {
  return url?.includes('facebook.com') || url?.includes('fb.watch')
}

function FeaturedCard({ post, onCardClick }) {
  return (
    <article
      key={post.id}
      className="featured-card"
      onClick={() => onCardClick?.(post)}
    >

      {post.also_top_post && (
        <div className="featured-card-badge">
          🏆 Top Post — {post.featured_month}
        </div>
      )}

      {post.media_url && (
        <div className="featured-card-media">
          {post.media_type?.startsWith('video/') &&
          !isYouTubeUrl(post.media_url) &&
          !isGoogleDriveUrl(post.media_url) &&
          !isFacebookUrl(post.media_url) ? (
            <video
              src={post.media_url}
              controls
              preload="metadata"
            />
          ) : isYouTubeUrl(post.media_url) ? (
            <iframe
              src={getYouTubeEmbedUrl(post.media_url)}
              title={post.heading}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : isGoogleDriveUrl(post.media_url) ? (
            <iframe
              src={getGoogleDrivePreviewUrl(post.media_url)}
              title={post.heading}
              allow="autoplay"
              allowFullScreen
            />
          ) : isFacebookUrl(post.media_url) ? (
            <FacebookEmbed url={post.media_url} />
          ) : (
            <img src={post.media_url} alt={post.heading} />
          )}
        </div>
      )}

      <div className="featured-card-content">
        <span className="featured-card-category">
          {post.content_type}
        </span>

        <h3 className="featured-card-heading">{post.heading}</h3>

        {post.description && (
          <p>{post.description}</p>
        )}

        {post.written_content && (
          <div className="featured-card-written">
            {post.written_content}
          </div>
        )}

        <div className="featured-card-author">
          <div className="featured-card-avatar">
            {post.profile_picture ? (
              <img
                src={post.profile_picture}
                alt={post.student_name}
              />
            ) : (
              post.student_name?.charAt(0).toUpperCase()
            )}
          </div>

          <div>
            <strong>{post.student_name}</strong>
            {(post.student_class || post.school) && (
              <span>
                {[
                  post.student_class ? `Class ${post.student_class}` : null,
                  post.school
                ].filter(Boolean).join(' • ')}
              </span>
            )}
          </div>
        </div>
      </div>

    </article>
  )
}

function Dashboard() {
  const { backendLoading } = useBackend()

  const [token, setToken] = useState(() =>
    localStorage.getItem('access_token')
  )

  const logout = () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('user_info')
    setToken(null)
    setUser(null)
  }

  const isLoggedIn = !!token

  const [featuredPosts, setFeaturedPosts] = useState([])
  const [selectedSubmission, setSelectedSubmission] = useState(null)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('user_info')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })

  const [searchOpen, setSearchOpen] = useState(false)
  const searchRef = useRef(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [allPublicSubmissions, setAllPublicSubmissions] = useState([])
  const [categoryCounts, setCategoryCounts] = useState(null)
  const [searchLoading, setSearchLoading] = useState(false)

  const specialCarouselRef = useRef(null)
  const automaticCarouselRef = useRef(null)
  const profileMenuRef = useRef(null)
  const categorySliderRef = useRef(null)
  const curveRafRef = useRef(null)
  const scrollSettleTimerRef = useRef(null)
  const isDraggingRef = useRef(false)
  const dragStartXRef = useRef(0)
  const dragScrollLeftRef = useRef(0)
  const hasDraggedRef = useRef(false)

  const CATEGORY_COUNT = 6

  const getLoopMetrics = useCallback((slider) => {
    const cards = slider?.children
    if (!cards || cards.length <= CATEGORY_COUNT) return null
    const step = cards[1].offsetLeft - cards[0].offsetLeft
    const setWidth = cards[CATEGORY_COUNT].offsetLeft - cards[0].offsetLeft
    return { step, setWidth }
  }, [])

  const updateCategoryCurve = useCallback(() => {
    const slider = categorySliderRef.current
    if (!slider) return

    const cards = slider.querySelectorAll('.showcase-category-card')
    if (!cards.length) return

    if (window.innerWidth <= 768) {
      cards.forEach((card) => {
        card.style.setProperty('--card-ry', '0deg')
        card.style.setProperty('--card-tz', '0px')
      })
      return
    }

    const rect = slider.getBoundingClientRect()
    const sliderCenter = rect.left + rect.width / 2
    const halfWidth = rect.width / 2 || 1
    const maxAngle = window.innerWidth > 1024 ? 25 : 16
    const maxAngleRad = maxAngle * (Math.PI / 180)
    const arcRadius = halfWidth / maxAngleRad

    cards.forEach((card) => {
      const cardRect = card.getBoundingClientRect()
      const cardCenter = cardRect.left + cardRect.width / 2
      const normalized = Math.max(-1.15, Math.min(1.15, (cardCenter - sliderCenter) / halfWidth))
      const angleDeg = -normalized * maxAngle
      const rad = Math.abs(angleDeg) * (Math.PI / 180)
      const translateZ = arcRadius * (1 - Math.cos(rad))

      card.style.setProperty('--card-ry', `${angleDeg.toFixed(2)}deg`)
      card.style.setProperty('--card-tz', `${translateZ.toFixed(2)}px`)
    })
  }, [])

  const normalizeLoopPosition = useCallback(() => {
    const slider = categorySliderRef.current
    if (!slider) return
    const metrics = getLoopMetrics(slider)
    if (!metrics || metrics.setWidth <= 0) return

    const { setWidth } = metrics
    let delta = 0
    if (slider.scrollLeft < setWidth * 0.45) {
      delta = setWidth
    } else if (slider.scrollLeft >= setWidth * 1.55) {
      delta = -setWidth
    }

    if (delta !== 0) {
      const prevBehavior = slider.style.scrollBehavior
      const prevSnap = slider.style.scrollSnapType
      slider.style.scrollBehavior = 'auto'
      slider.style.scrollSnapType = 'none'
      slider.scrollLeft += delta
      if (isDraggingRef.current) {
        dragScrollLeftRef.current += delta
      }
      updateCategoryCurve()
      void slider.offsetWidth
      if (!isDraggingRef.current) {
        slider.style.scrollSnapType = prevSnap || 'x mandatory'
        slider.style.scrollBehavior = prevBehavior || 'smooth'
      }
    }
  }, [getLoopMetrics, updateCategoryCurve])

  const handleCategoryScroll = useCallback(() => {
    if (curveRafRef.current) {
      cancelAnimationFrame(curveRafRef.current)
    }
    curveRafRef.current = requestAnimationFrame(() => {
      updateCategoryCurve()
      curveRafRef.current = null
    })

    if (scrollSettleTimerRef.current) {
      clearTimeout(scrollSettleTimerRef.current)
    }
    scrollSettleTimerRef.current = setTimeout(() => {
      if (!isDraggingRef.current) {
        normalizeLoopPosition()
      }
    }, 120)
  }, [normalizeLoopPosition, updateCategoryCurve])

  const scheduleCurveUpdate = useCallback(() => {
    if (curveRafRef.current) {
      cancelAnimationFrame(curveRafRef.current)
    }
    curveRafRef.current = requestAnimationFrame(() => {
      updateCategoryCurve()
      curveRafRef.current = null
    })
  }, [updateCategoryCurve])

  const scrollCategorySlider = (direction) => {
    const slider = categorySliderRef.current
    if (!slider) return
    const metrics = getLoopMetrics(slider)
    const gap = window.innerWidth <= 768 ? 14 : 16
    const card = slider.querySelector('.showcase-category-card')
    const step = metrics?.step || (card ? card.offsetWidth + gap : 360)
    const setWidth = metrics?.setWidth || step * CATEGORY_COUNT

    if (direction < 0 && slider.scrollLeft - step < step * 0.5) {
      slider.style.scrollBehavior = 'auto'
      slider.style.scrollSnapType = 'none'
      slider.scrollLeft += setWidth
      updateCategoryCurve()
      void slider.offsetWidth
      slider.style.scrollSnapType = 'x mandatory'
      slider.style.scrollBehavior = 'smooth'
    } else if (
      direction > 0 &&
      slider.scrollLeft + step > slider.scrollWidth - slider.clientWidth - step * 0.5
    ) {
      slider.style.scrollBehavior = 'auto'
      slider.style.scrollSnapType = 'none'
      slider.scrollLeft -= setWidth
      updateCategoryCurve()
      void slider.offsetWidth
      slider.style.scrollSnapType = 'x mandatory'
      slider.style.scrollBehavior = 'smooth'
    }

    slider.scrollBy({
      left: direction * step,
      behavior: 'smooth',
    })
  }

  const handleSliderPointerDown = (e) => {
    if (e.pointerType === 'touch') return
    if (e.button !== 0 && e.pointerType === 'mouse') return
    const slider = categorySliderRef.current
    if (!slider) return
    isDraggingRef.current = true
    hasDraggedRef.current = false
    dragStartXRef.current = e.clientX
    dragScrollLeftRef.current = slider.scrollLeft
  }

  const handleSliderPointerMove = (e) => {
    if (!isDraggingRef.current) return
    const slider = categorySliderRef.current
    if (!slider) return
    const diff = e.clientX - dragStartXRef.current
    if (Math.abs(diff) > 15) {
      if (!hasDraggedRef.current) {
        hasDraggedRef.current = true
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch (_) {}
      }
      slider.style.scrollBehavior = 'auto'
      slider.style.scrollSnapType = 'none'
      slider.classList.add('is-dragging')
      slider.scrollLeft = dragScrollLeftRef.current - diff
      normalizeLoopPosition()
    }
  }

  const handleSliderPointerUp = (e) => {
    if (!isDraggingRef.current) return
    isDraggingRef.current = false
    const slider = categorySliderRef.current
    if (slider) {
      try {
        if (e && e.currentTarget && e.pointerId && e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId)
        }
      } catch (_) {}
      slider.classList.remove('is-dragging')
      slider.style.scrollBehavior = 'smooth'
      slider.style.scrollSnapType = 'x mandatory'
      normalizeLoopPosition()
    }
    setTimeout(() => {
      hasDraggedRef.current = false
    }, 100)
  }

  useEffect(() => {
    const slider = categorySliderRef.current
    if (slider) {
      const metrics = getLoopMetrics(slider)
      if (metrics && metrics.setWidth > 0) {
        slider.style.scrollBehavior = 'auto'
        slider.style.scrollSnapType = 'none'
        slider.scrollLeft = metrics.setWidth
        void slider.offsetWidth
        slider.style.scrollSnapType = 'x mandatory'
        slider.style.scrollBehavior = 'smooth'
      }
    }
    updateCategoryCurve()

    const handleResize = () => {
      normalizeLoopPosition()
      scheduleCurveUpdate()
    }
    window.addEventListener('resize', handleResize)
    return () => {
      window.removeEventListener('resize', handleResize)
      if (curveRafRef.current) {
        cancelAnimationFrame(curveRafRef.current)
      }
      if (scrollSettleTimerRef.current) {
        clearTimeout(scrollSettleTimerRef.current)
      }
    }
  }, [getLoopMetrics, normalizeLoopPosition, scheduleCurveUpdate, updateCategoryCurve])

  useEffect(() => {
    if (!token || backendLoading) return

    fetch(`${API_URL}/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then((response) => {
        if (response.status === 401 || response.status === 403) {
          localStorage.removeItem('access_token')
          localStorage.removeItem('user_info')
          setToken(null)
          setUser(null)
          return null
        }

        if (!response.ok) {
          throw new Error('Could not load user profile.')
        }

        return response.json()
      })
      .then((data) => {
        if (data) {
          setUser(data)
          localStorage.setItem('user_info', JSON.stringify(data))
        }
      })
      .catch((error) => {
        console.error('Error fetching user profile:', error)
      })
  }, [token, backendLoading])

  useEffect(() => {
    if (backendLoading) return

    fetch(`${API_URL}/featured/`)
      .then((response) => {
        if (!response.ok) {
          throw new Error('Could not load featured posts.')
        }

        return response.json()
      })
      .then((data) => {
        setFeaturedPosts(data)
      })
      .catch((error) => {
        console.error('Error fetching featured posts:', error)
      })
  }, [backendLoading])

  useEffect(() => {
    if (backendLoading) return
    let isMounted = true

    fetch(`${API_URL}/submissions/public`)
      .then((response) => {
        if (!response.ok) {
          throw new Error('Could not load submissions.')
        }
        return response.json()
      })
      .then((data) => {
        if (!isMounted || !Array.isArray(data)) return
        setAllPublicSubmissions(data)

        const counts = {}
        data.forEach((submission) => {
          if (submission.content_type) {
            counts[submission.content_type] = (counts[submission.content_type] || 0) + 1
          }
        })
        setCategoryCounts(counts)
      })
      .catch((error) => {
        console.error('Error fetching public submissions:', error)
      })

    return () => {
      isMounted = false
    }
  }, [backendLoading])

  useEffect(() => {
    if (!searchOpen || allPublicSubmissions.length > 0) return

    fetch(`${API_URL}/submissions/public`)
      .then((response) => response.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setAllPublicSubmissions(data)
        }
      })
      .catch((error) => {
        console.error('Error fetching search data:', error)
      })
  }, [searchOpen, allPublicSubmissions.length])

  useEffect(() => {
    const query = searchQuery.trim().toLowerCase()

    if (!query) {
      setSearchResults([])
      return
    }

    const results = allPublicSubmissions.filter((submission) => {
      return (
        submission.heading?.toLowerCase().includes(query) ||
        submission.description?.toLowerCase().includes(query) ||
        submission.student_name?.toLowerCase().includes(query) ||
        submission.school?.toLowerCase().includes(query) ||
        submission.content_type?.toLowerCase().includes(query)
      )
    })

    setSearchResults(results)
  }, [searchQuery, allPublicSubmissions])

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target)
      ) {
        setProfileMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  useEffect(() => {
    const handleSearchOutsideClick = (event) => {
      if (
        searchOpen &&
        searchRef.current &&
        !searchRef.current.contains(event.target)
      ) {
        setSearchOpen(false)
        setSearchQuery('')
      }
    }

    document.addEventListener('mousedown', handleSearchOutsideClick)

    return () => {
      document.removeEventListener('mousedown', handleSearchOutsideClick)
    }
  }, [searchOpen])

  const scrollCarousel = (ref, direction) => {
    if (!ref.current) return

    ref.current.scrollBy({
      left: direction * 360,
      behavior: 'smooth',
    })
  }

  const categories = [
    {
      title: 'Writing',
      tags: 'STORIES • ESSAYS • CREATIVE WRITING',
      description: 'Stories, essays & creative writing',
      singular: 'Entry submitted',
      plural: 'Entries submitted',
      type: 'Writing',
      number: '01',
      image: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80',
      icon: '/Icons/writing.svg',
    },
    {
      title: 'Drawing',
      tags: 'SKETCHES • PAINTINGS • ILLUSTRATIONS',
      description: 'Sketches, paintings & illustrations',
      singular: 'Artwork',
      plural: 'Artworks',
      type: 'Drawing',
      number: '02',
      image: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=900&q=80',
      icon: '/Icons/drawing.svg',
    },
    {
      title: 'Poetry',
      tags: 'VERSE • POETRY • COMPOSITIONS',
      description: 'Poetry & original compositions',
      singular: 'Poem',
      plural: 'Poems',
      type: 'Poem',
      number: '03',
      image: 'https://images.unsplash.com/photo-1649832708151-8221e8cc9e96?q=80&w=1074&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D',
      icon: '/Icons/poem.svg',
    },
    {
      title: 'Song',
      tags: 'MELODY • LYRICS • ORIGINAL SONGS',
      description: 'Original songs & musical creations',
      singular: 'Song',
      plural: 'Songs',
      type: 'Song',
      number: '04',
      image: '/song-card.png',
      icon: '/Icons/song.svg',
    },
    {
      title: 'Instrumental',
      tags: 'INSTRUMENTS • MELODY • RHYTHM',
      description: 'Instrumental performances',
      singular: 'Performance',
      plural: 'Performances',
      type: 'Instrumental',
      number: '05',
      image: 'https://images.unsplash.com/photo-1520523839897-bd0b52f945a0?auto=format&fit=crop&w=900&q=80',
      icon: '/Icons/instrument.svg',
    },
    {
      title: 'Dance',
      tags: 'CLASSICAL • CONTEMPORARY • FOLK',
      description: 'Classical, contemporary & folk dance',
      singular: 'Performance',
      plural: 'Performances',
      type: 'Dance',
      number: '06',
      image: '/dance-card.png',
      icon: '/Icons/dance.svg',
    },
  ]

  const getCategoryCountLabel = (category) => {
    if (!categoryCounts) {
      return category.description
    }
    const count = categoryCounts[category.type] ?? 0
    return `${count} ${count === 1 ? category.singular : category.plural}`
  }

  const specialPosts = featuredPosts.filter(
    (post) => post.feature_type === 'special'
  )

  const automaticPosts = featuredPosts.filter(
    (post) => post.feature_type === 'automatic'
  )

  const getInitials = (name) => {
    if (!name) return '?'

    const parts = name.trim().split(/\s+/)

    if (parts.length === 1) {
      return parts[0].charAt(0).toUpperCase()
    }

    return (
      parts[0].charAt(0) +
      parts[parts.length - 1].charAt(0)
    ).toUpperCase()
  }

  return (
    <div className="magazine">

      <Navbar theme="dark" />

      {searchOpen && (
        <div className="dash-search-overlay">
          <div className="dash-search-box" ref={searchRef}>

            <div className="dash-search-input-row">
              <input
                type="text"
                value={searchQuery}
                onChange={(event) =>
                  setSearchQuery(event.target.value)
                }
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && searchResults.length > 0) {
                    const submission = searchResults[0]

                    window.location.href = `/category/${encodeURIComponent(
                      submission.content_type
                    )}?post=${submission.share_token}`
                  }
                }}
                placeholder="Search Academic Arc..."
                autoFocus
              />

              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false)
                  setSearchQuery('')
                }}
                aria-label="Close search"
              >
                ×
              </button>
            </div>

            {searchQuery.trim() && (
              <div className="dash-search-results">
                {searchResults.length > 0 ? (
                  searchResults.map((submission) => (
                    <button
                      key={submission.id}
                      type="button"
                      className="dash-search-result-item"
                      onClick={() => {
                        window.location.href = `/category/${encodeURIComponent(
                          submission.content_type
                        )}?post=${submission.share_token}`
                      }}
                    >
                      <strong>{submission.heading || 'Untitled'}</strong>
                      <span>
                        {submission.content_type} · {submission.student_name || 'Academic Arc'}
                      </span>
                    </button>
                  ))
                ) : (
                  <div className="dash-search-no-results">
                    No submissions found.
                  </div>
                )}
              </div>
            )}

          </div>
        </div>
      )}

      <main className="showcase-section">
        <div className="showcase-card">
          {/* HERO ROW */}
          <div className="showcase-hero">
            <div className="showcase-hero-content">
              <div className="showcase-badge">
                <span className="showcase-badge-star">✦</span> STUDENT CREATIVITY
              </div>

              <h1 className="showcase-title">
                Student <span className="showcase-talent-text">Talent</span> Showcase
              </h1>

              <p className="showcase-description">
                Create, share and inspire with writing, poetry, drawing, music and other original student creations.
              </p>
            </div>
          </div>

          {/* CATEGORIES SECTION */}
          <section className="categories-showcase" aria-label="Talent categories">
            <div className="showcase-slider-container">
              <div
                className="showcase-slider"
                ref={categorySliderRef}
                onScroll={handleCategoryScroll}
                onPointerDown={handleSliderPointerDown}
                onPointerMove={handleSliderPointerMove}
                onPointerUp={handleSliderPointerUp}
                onPointerCancel={handleSliderPointerUp}
                onMouseLeave={handleSliderPointerUp}
              >
                {[0, 1, 2].flatMap((loopIdx) =>
                  categories.map((category) => (
                    <Link
                      key={`${loopIdx}-${category.type}`}
                      to={`/category/${encodeURIComponent(category.type)}`}
                      className="showcase-category-card"
                      draggable={false}
                      onDragStart={(e) => e.preventDefault()}
                      onClick={(e) => {
                        if (hasDraggedRef.current) {
                          e.preventDefault()
                          e.stopPropagation()
                        }
                      }}
                    >
                      <div
                        className="showcase-card-bg"
                        style={{ backgroundImage: `url(${category.image})` }}
                        aria-hidden="true"
                      />
                      <div className="showcase-card-overlay" />

                      <div className="showcase-card-top">
                        <span className="showcase-card-number">{category.number}</span>
                        <img
                          src={category.icon}
                          alt=""
                          aria-hidden="true"
                          className="showcase-card-icon"
                          draggable={false}
                        />
                      </div>

                      <div className="showcase-card-bottom">
                        <div className="showcase-card-info">
                          <span className="showcase-card-tags">{category.tags}</span>
                          <h3 className="showcase-card-title">{category.title}</h3>
                          <p className="showcase-card-count">{getCategoryCountLabel(category)}</p>
                        </div>
                      </div>
                    </Link>
                  ))
                )}
              </div>

              {/* BOTTOM CAROUSEL CONTROLS + SUBMIT LINK */}
              <div className="categories-controls">
                <div className="categories-arrows">
                  <button
                    type="button"
                    className="categories-arrow-btn"
                    onClick={() => scrollCategorySlider(-1)}
                    aria-label="Previous categories"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="19" y1="12" x2="5" y2="12" />
                      <polyline points="12 19 5 12 12 5" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    className="categories-arrow-btn"
                    onClick={() => scrollCategorySlider(1)}
                    aria-label="Next categories"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </button>
                </div>

                <Link to="/submit" className="categories-submit-link">
                  <span>Submit</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </Link>
              </div>
            </div>
          </section>
        </div>
      </main>

      {featuredPosts.length > 0 && (
        <section className="featured-section">

          {/* SPECIAL MENTIONS */}
          {specialPosts.length > 0 && (
            <div className="featured-group">

              <div className="featured-section-header">
                <div>
                  <div className="section-label">
                    • FEATURED
                  </div>

                  <h2>Special Mentions</h2>

                  <p>
                    Discover student work specially selected by Academic Arc.
                  </p>
                </div>

                <div className="featured-carousel-controls">
                    <button
                        onClick={() => scrollCarousel(specialCarouselRef, -1)}
                        aria-label="Previous special mentions"
                    >
                        <img
                            src="/Icons/dropdown.svg"
                            alt=""
                            className="carousel-arrow previous"
                        />
                    </button>

                    <button
                        onClick={() => scrollCarousel(specialCarouselRef, 1)}
                        aria-label="Next special mentions"
                    >
                        <img
                            src="/Icons/dropdown.svg"
                            alt=""
                            className="carousel-arrow next"
                        />
                    </button>
                </div>
              </div>

              <div
                className="featured-carousel"
                ref={specialCarouselRef}
              >
                {specialPosts.map((post) => (
                  <FeaturedCard
                    key={post.id}
                    post={post}
                    onCardClick={setSelectedSubmission}
                  />
                ))}
              </div>

            </div>
          )}

          {/* AUTOMATIC TOP POSTS */}
          {automaticPosts.length > 0 && (
            <div className="featured-group automatic-featured-group">

              <div className="featured-section-header">
                <div>
                  <div className="section-label">
                    • TOP POSTS
                  </div>

                  <h2>
                    Top Posts — {automaticPosts[0].featured_month}
                  </h2>

                  <p>
                    The most-liked submissions from the previous month.
                  </p>
                </div>

                <div className="featured-carousel-controls">
                    <button
                        onClick={() => scrollCarousel(automaticCarouselRef, -1)}
                        aria-label="Previous top posts"
                    >
                        <img
                            src="/Icons/dropdown.svg"
                            alt=""
                            className="carousel-arrow previous"
                        />
                    </button>

                    <button
                        onClick={() => scrollCarousel(automaticCarouselRef, 1)}
                        aria-label="Next top posts"
                    >
                        <img
                            src="/Icons/dropdown.svg"
                            alt=""
                            className="carousel-arrow next"
                        />
                    </button>
                </div>
              </div>

              <div
                className="featured-carousel"
                ref={automaticCarouselRef}
              >
                {automaticPosts.map((post) => (
                  <FeaturedCard
                    key={post.id}
                    post={post}
                    onCardClick={setSelectedSubmission}
                  />
                ))}
              </div>

            </div>
          )}

        </section>
      )}

      {/* EDITORIAL BLOG SECTION (BELOW FEATURED) */}
      <BlogSection />

      {/* SUBMISSION VIEWER POPUP MODAL */}
      {selectedSubmission && (
        <SubmissionModal
          submission={selectedSubmission}
          onClose={() => setSelectedSubmission(null)}
          onDelete={(id) => {
            setSpecialPosts((prev) => prev.filter((p) => p.id !== id))
            setAutomaticPosts((prev) => prev.filter((p) => p.id !== id))
            setSelectedSubmission(null)
          }}
        />
      )}
    </div>
  )
}

export default Dashboard