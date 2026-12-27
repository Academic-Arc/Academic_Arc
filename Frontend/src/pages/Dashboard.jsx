import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { API_URL } from '../config'
import { useBackend } from '../BackendContext'
import './Dashboard.css'
import FacebookEmbed from './FacebookEmbed'
import Navbar from '../components/Navbar'
import BlogSection from '../components/BlogSection'
import SubmissionModal from '../components/SubmissionModal'
import AmbientCanvas from '../components/AmbientCanvas'
import { useSEO, SITE_URL, DEFAULT_TITLE, DEFAULT_DESCRIPTION } from '../utils/seo'

gsap.registerPlugin(ScrollTrigger)

const isYouTubeUrl = (url) =>
  url?.includes('youtube.com') || url?.includes('youtu.be')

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

const isGoogleDriveUrl = (url) => url?.includes('drive.google.com')

const getGoogleDrivePreviewUrl = (url) => {
  const match = url.match(/\/d\/([^/]+)/)
  if (match) {
    return `https://drive.google.com/file/d/${match[1]}/preview`
  }
  return url
}

const isFacebookUrl = (url) =>
  url?.includes('facebook.com') || url?.includes('fb.watch')

const CATEGORIES = [
  {
    title: 'All Posts',
    tags: 'EVERY CATEGORY • FULL ARCHIVE',
    description: 'Explore all student creations',
    singular: 'Creation',
    plural: 'Creations',
    type: 'All',
    number: '01',
    image:
      'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?auto=format&fit=crop&w=900&q=80',
    icon: '/Icons/all.svg',
  },
  {
    title: 'Writing',
    tags: 'STORIES • ESSAYS • CREATIVE WRITING',
    description: 'Stories, essays & creative writing',
    singular: 'Entry submitted',
    plural: 'Entries submitted',
    type: 'Writing',
    number: '02',
    image:
      'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80',
    icon: '/Icons/writing.svg',
  },
  {
    title: 'Drawing',
    tags: 'SKETCHES • PAINTINGS • ILLUSTRATIONS',
    description: 'Sketches, paintings & illustrations',
    singular: 'Artwork',
    plural: 'Artworks',
    type: 'Drawing',
    number: '03',
    image:
      'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=900&q=80',
    icon: '/Icons/drawing.svg',
  },
  {
    title: 'Poetry',
    tags: 'VERSE • POETRY • COMPOSITIONS',
    description: 'Poetry & original compositions',
    singular: 'Poem',
    plural: 'Poems',
    type: 'Poem',
    number: '04',
    image:
      'https://images.unsplash.com/photo-1649832708151-8221e8cc9e96?q=80&w=1074&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D',
    icon: '/Icons/poem.svg',
  },
  {
    title: 'Song',
    tags: 'MELODY • LYRICS • ORIGINAL SONGS',
    description: 'Original songs & musical creations',
    singular: 'Song',
    plural: 'Songs',
    type: 'Song',
    number: '05',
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
    number: '06',
    image:
      'https://images.unsplash.com/photo-1520523839897-bd0b52f945a0?auto=format&fit=crop&w=900&q=80',
    icon: '/Icons/instrument.svg',
  },
  {
    title: 'Dance',
    tags: 'CLASSICAL • CONTEMPORARY • FOLK',
    description: 'Classical, contemporary & folk dance',
    singular: 'Performance',
    plural: 'Performances',
    type: 'Dance',
    number: '07',
    image: '/dance-card.png',
    icon: '/Icons/dance.svg',
  },
]

const HERO_IMAGES = [
  '/Hero/pc1.png',
  '/Hero/pc2.png',
  '/Hero/pc3.png',
  '/Hero/pc4.png',
  '/Hero/pc5.png',
]

const CREATIVE_PROMPTS = [
  {
    category: 'Writing',
    prompt: 'Write a 300-word story about a letter found inside an old library book.',
  },
  {
    category: 'Poetry',
    prompt: 'Compose a six-line verse capturing the sound of rain on a tin roof.',
  },
  {
    category: 'Drawing',
    prompt: 'Sketch your favorite quiet corner of campus using only warm light and shadow.',
  },
  {
    category: 'Song',
    prompt: 'Write a chorus inspired by the feeling of finishing your final exam.',
  },
  {
    category: 'Instrumental',
    prompt: 'Record a 60-second acoustic motif that starts slow and builds to a crescendo.',
  },
  {
    category: 'Dance',
    prompt: 'Choreograph an eight-count sequence blending classical posture with modern rhythm.',
  },
]

const CATEGORY_COUNT = CATEGORIES.length

function useCountUp(target, duration = 900) {
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (!target || target <= 0) return

    let frameId = null
    const start = performance.now()

    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setValue(Math.round(eased * target))
      if (progress < 1) {
        frameId = requestAnimationFrame(tick)
      }
    }

    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [target, duration])

  return !target || target <= 0 ? 0 : value
}

function FeaturedMedia({ post }) {
  if (!post.media_url) return null

  return (
    <div className="arc-featured-media">
      {post.media_type?.startsWith('video/') &&
      !isYouTubeUrl(post.media_url) &&
      !isGoogleDriveUrl(post.media_url) &&
      !isFacebookUrl(post.media_url) ? (
        <video src={post.media_url} controls preload="metadata" />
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
        <img src={post.media_url} alt={post.heading} loading="lazy" />
      )}
    </div>
  )
}

function FeaturedCard({ post, onCardClick, isSpotlight = false }) {
  return (
    <article
      className={`arc-featured-card ${isSpotlight ? 'is-spotlight' : ''} ${
        post.media_url ? 'has-media' : 'no-media'
      }`}
      onClick={() => onCardClick?.(post)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onCardClick?.(post)
        }
      }}
    >
      {post.also_top_post && (
        <div className="arc-featured-badge">
          🏆 Top Post — {post.featured_month}
        </div>
      )}

      <FeaturedMedia post={post} />

      <div className="arc-featured-body">
        <div className="arc-featured-meta-top">
          <span className="arc-featured-cat">{post.content_type}</span>
          {post.featured_month && (
            <span className="arc-featured-month">{post.featured_month}</span>
          )}
        </div>

        <h3 className="arc-featured-heading">{post.heading}</h3>

        {post.description && (
          <p className="arc-featured-desc">{post.description}</p>
        )}

        {post.written_content && (
          <div className="arc-featured-written">{post.written_content}</div>
        )}

        <div className="arc-featured-footer">
          <div className="arc-featured-author">
            <div className="arc-featured-avatar">
              {post.profile_picture ? (
                <img src={post.profile_picture} alt={post.student_name} />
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
                    post.school,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </span>
              )}
            </div>
          </div>

          <span className="arc-featured-open-pill">
            View <span aria-hidden="true">→</span>
          </span>
        </div>
      </div>
    </article>
  )
}

function Dashboard() {
  const { backendLoading } = useBackend()

  useSEO({
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    path: '/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      url: `${SITE_URL}/`,
      isPartOf: {
        '@type': 'WebSite',
        name: 'Academic Arc',
        url: SITE_URL,
      },
    },
  })

  const [token, setToken] = useState(() =>
    localStorage.getItem('access_token')
  )
  const [featuredPosts, setFeaturedPosts] = useState([])
  const [selectedSubmission, setSelectedSubmission] = useState(null)
  const [allPublicSubmissions, setAllPublicSubmissions] = useState([])
  const [categoryCounts, setCategoryCounts] = useState(null)

  // Interactive Featured Gallery Tabs & Filter
  const [featuredTab, setFeaturedTab] = useState('all') // 'all' | 'special' | 'automatic'
  const [featuredTypeFilter, setFeaturedTypeFilter] = useState('All')

  // Interactive Creative Spark Prompt
  const [promptIdx, setPromptIdx] = useState(0)
  const [promptFlipping, setPromptFlipping] = useState(false)

  // Rotating Hero Gallery Images (/Hero/pc1.png .. pc5.png)
  const [heroImgIdx, setHeroImgIdx] = useState(0)

  // Panoramic 3D Category Slider & Smooth Scroll Refs
  const dashboardRef = useRef(null)
  const lenisRef = useRef(null)
  const studioRef = useRef(null)
  const categorySliderRef = useRef(null)
  const curveRafRef = useRef(null)
  const scrollSettleTimerRef = useRef(null)
  const isDraggingRef = useRef(false)
  const dragStartXRef = useRef(0)
  const dragScrollLeftRef = useRef(0)
  const hasDraggedRef = useRef(false)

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

    const scrollLeft = slider.scrollLeft
    const clientWidth = slider.clientWidth
    const sliderCenter = scrollLeft + clientWidth / 2
    const halfWidth = clientWidth / 2 || 1
    const maxAngle = window.innerWidth > 1024 ? 25 : 16
    const maxAngleRad = maxAngle * (Math.PI / 180)
    const arcRadius = halfWidth / maxAngleRad

    const updates = Array.from(cards, (card) => {
      const cardCenter = card.offsetLeft + card.offsetWidth / 2
      const normalized = Math.max(
        -1.15,
        Math.min(1.15, (cardCenter - sliderCenter) / halfWidth)
      )
      const angleDeg = -normalized * maxAngle
      const rad = Math.abs(angleDeg) * (Math.PI / 180)
      const translateZ = arcRadius * (1 - Math.cos(rad))
      return {
        card,
        ry: `${angleDeg.toFixed(2)}deg`,
        tz: `${translateZ.toFixed(2)}px`,
      }
    })

    for (const { card, ry, tz } of updates) {
      card.style.setProperty('--card-ry', ry)
      card.style.setProperty('--card-tz', tz)
    }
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
      slider.scrollLeft + step >
        slider.scrollWidth - slider.clientWidth - step * 0.5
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
        } catch {
          // ignore pointer capture errors
        }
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
        if (
          e &&
          e.currentTarget &&
          e.pointerId &&
          e.currentTarget.hasPointerCapture?.(e.pointerId)
        ) {
          e.currentTarget.releasePointerCapture(e.pointerId)
        }
      } catch {
        // ignore pointer capture release errors
      }
      slider.classList.remove('is-dragging')
      slider.style.scrollBehavior = 'smooth'
      slider.style.scrollSnapType = 'x mandatory'
      normalizeLoopPosition()
    }
    setTimeout(() => {
      hasDraggedRef.current = false
    }, 100)
  }

  // Initialize panoramic slider position and resize listeners
  useEffect(() => {
    const slider = categorySliderRef.current
    if (slider) {
      const metrics = getLoopMetrics(slider)
      const centerCard = slider.children[CATEGORY_COUNT]
      if (metrics && metrics.setWidth > 0 && centerCard) {
        const gap = window.innerWidth <= 768 ? 14 : 16
        slider.style.scrollBehavior = 'auto'
        slider.style.scrollSnapType = 'none'
        if (window.innerWidth <= 768) {
          slider.scrollLeft = metrics.setWidth
        } else {
          const pairCenter =
            centerCard.offsetLeft + centerCard.offsetWidth + gap / 2
          slider.scrollLeft = pairCenter - slider.clientWidth / 2
        }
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
  }, [
    getLoopMetrics,
    normalizeLoopPosition,
    scheduleCurveUpdate,
    updateCategoryCurve,
  ])

  // Auto-rotate Hero images 1 -> 2 -> 3 -> 4 -> 5 -> 1
  useEffect(() => {
    const timer = setInterval(() => {
      setHeroImgIdx((prev) => (prev + 1) % HERO_IMAGES.length)
    }, 3800)
    return () => clearInterval(timer)
  }, [])

  // Fetch user profile
  useEffect(() => {
    if (!token || backendLoading) return

    fetch(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((response) => {
        if (response.status === 401 || response.status === 403) {
          localStorage.removeItem('access_token')
          localStorage.removeItem('user_info')
          setToken(null)
          return null
        }
        if (!response.ok) throw new Error('Could not load user profile.')
        return response.json()
      })
      .then((data) => {
        if (data) {
          localStorage.setItem('user_info', JSON.stringify(data))
        }
      })
      .catch((error) => {
        console.error('Error fetching user profile:', error)
      })
  }, [token, backendLoading])

  // Fetch featured posts
  useEffect(() => {
    if (backendLoading) return

    fetch(`${API_URL}/featured/`)
      .then((response) => {
        if (!response.ok) throw new Error('Could not load featured posts.')
        return response.json()
      })
      .then((data) => {
        if (Array.isArray(data)) setFeaturedPosts(data)
      })
      .catch((error) => {
        console.error('Error fetching featured posts:', error)
      })
  }, [backendLoading])

  // Fetch public submissions for counts & telemetry
  useEffect(() => {
    if (backendLoading) return
    let isMounted = true

    fetch(`${API_URL}/submissions/public`)
      .then((response) => {
        if (!response.ok) throw new Error('Could not load submissions.')
        return response.json()
      })
      .then((data) => {
        if (!isMounted || !Array.isArray(data)) return
        setAllPublicSubmissions(data)

        const counts = {}
        data.forEach((submission) => {
          if (submission.content_type) {
            counts[submission.content_type] =
              (counts[submission.content_type] || 0) + 1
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

  // Lenis Smooth Inertia Scroll + GSAP ScrollTrigger (Studio Fief scroll architecture)
  useEffect(() => {
    if (backendLoading) return

    const prefersReducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches
    if (prefersReducedMotion) return

    const lenis = new Lenis({
      duration: 1.25,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.5,
    })
    lenisRef.current = lenis

    const onLenisScroll = () => ScrollTrigger.update()
    lenis.on('scroll', onLenisScroll)

    const updateLenis = (time) => {
      lenis.raf(time * 1000)
    }
    gsap.ticker.add(updateLenis)
    gsap.ticker.lagSmoothing(0)

    const ctx = gsap.context(() => {
      // Top scroll progress bar
      gsap.to('.arc-scroll-progress', {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: dashboardRef.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
        },
      })

      // Hero parallax scrub (Studio Fief style)
      gsap.to('.arc-hero-flank-left', {
        yPercent: -14,
        rotate: -5,
        scale: 1.04,
        ease: 'none',
        scrollTrigger: {
          trigger: '.arc-hero',
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      })

      gsap.to('.arc-hero-flank-right', {
        yPercent: 12,
        rotate: 5,
        scale: 1.04,
        ease: 'none',
        scrollTrigger: {
          trigger: '.arc-hero',
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      })

      gsap.to('.arc-hero-center', {
        y: -26,
        opacity: 0.72,
        ease: 'none',
        scrollTrigger: {
          trigger: '.arc-hero',
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      })

      // Subtle scroll-linked horizontal drift on marquee
      gsap.to('.arc-marquee-band', {
        xPercent: -4,
        ease: 'none',
        scrollTrigger: {
          trigger: '.arc-marquee-band',
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.6,
        },
      })

    }, dashboardRef)

    return () => {
      ctx.revert()
      gsap.ticker.remove(updateLenis)
      lenis.off('scroll', onLenisScroll)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [backendLoading])

  // Bidirectional scroll reveal for all [data-gsap-reveal] sections (including async featured)
  useEffect(() => {
    if (backendLoading) return

    const ctx = gsap.context(() => {
      gsap.utils.toArray('[data-gsap-reveal]').forEach((el) => {
        gsap.fromTo(
          el,
          { y: 34, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.75,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 84%',
              end: 'bottom 12%',
              toggleActions: 'play reverse play reverse',
            },
          }
        )
      })
    }, dashboardRef)

    const timer = setTimeout(() => {
      ScrollTrigger.refresh()
    }, 120)

    return () => {
      clearTimeout(timer)
      ctx.revert()
    }
  }, [backendLoading, featuredPosts, featuredTab, featuredTypeFilter])

  const getCategoryCountLabel = (category) => {
    if (!categoryCounts) return category.description
    const count =
      category.type === 'All'
        ? Object.values(categoryCounts).reduce((sum, n) => sum + (n || 0), 0)
        : categoryCounts[category.type] ?? 0
    return `${count} ${count === 1 ? category.singular : category.plural}`
  }

  const totalSubmissions = allPublicSubmissions.length
  const animatedTotal = useCountUp(totalSubmissions, 1000)
  const animatedFeatured = useCountUp(featuredPosts.length, 900)

  const specialPosts = useMemo(
    () => featuredPosts.filter((post) => post.feature_type === 'special'),
    [featuredPosts]
  )
  const automaticPosts = useMemo(
    () => featuredPosts.filter((post) => post.feature_type === 'automatic'),
    [featuredPosts]
  )

  const visibleFeaturedPosts = useMemo(() => {
    let base = featuredPosts
    if (featuredTab === 'special') base = specialPosts
    if (featuredTab === 'automatic') base = automaticPosts

    if (featuredTypeFilter !== 'All') {
      base = base.filter((p) => p.content_type === featuredTypeFilter)
    }
    return base
  }, [featuredPosts, specialPosts, automaticPosts, featuredTab, featuredTypeFilter])

  const availableFeaturedTypes = useMemo(() => {
    const types = new Set(featuredPosts.map((p) => p.content_type).filter(Boolean))
    return ['All', ...Array.from(types)]
  }, [featuredPosts])

  const handleNextPrompt = () => {
    setPromptFlipping(true)
    setTimeout(() => {
      setPromptIdx((prev) => (prev + 1) % CREATIVE_PROMPTS.length)
      setPromptFlipping(false)
    }, 220)
  }

  const scrollToStudio = () => {
    if (lenisRef.current && studioRef.current) {
      lenisRef.current.scrollTo(studioRef.current, { duration: 1.25 })
    } else {
      studioRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const activePrompt = CREATIVE_PROMPTS[promptIdx]

  return (
    <div className="arc-dashboard" ref={dashboardRef}>
      <div className="arc-scroll-progress" aria-hidden="true" />
      {/* ANIMATED BACKGROUND LAYER */}
      <div className="arc-bg-stage" aria-hidden="true">
        <AmbientCanvas />
        <div className="arc-orb arc-orb-1" />
        <div className="arc-orb arc-orb-2" />
        <div className="arc-grid-overlay" />
      </div>

      <Navbar theme="dark" />

      {/* ============================================================
          1. CENTERPIECE HERO WITH ROTATING FLANKING GALLERY
         ============================================================ */}
      <header className="arc-hero">
        <div className="arc-hero-flank arc-hero-flank-left" aria-hidden="true">
          {HERO_IMAGES.map((src, idx) => (
            <img
              key={src}
              src={src}
              alt=""
              aria-hidden={idx !== heroImgIdx}
              className={`arc-hero-flank-img ${
                idx === heroImgIdx ? 'is-active' : ''
              }`}
            />
          ))}
        </div>

        <div className="arc-hero-center">
          <div className="arc-eyebrow">
            <span className="arc-pulse-dot" aria-hidden="true" />
            <span>✦ STUDENT CREATIVITY STUDIO</span>
          </div>

          <h1 className="arc-hero-title">
            Where Student <span className="arc-accent-word">Talent</span> Comes Alive.
          </h1>

          <p className="arc-hero-subtitle">
            Create, share, and inspire with writing, poetry, drawing, original
            music, and dance — curated in a living digital showcase.
          </p>

          <div className="arc-hero-actions">
            <Link to="/submit" className="arc-btn-primary">
              <span>Submit Your Work</span>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </Link>

            <button
              type="button"
              className="arc-btn-ghost"
              onClick={scrollToStudio}
            >
              <span>Explore Disciplines</span>
              <span className="arc-btn-arrow" aria-hidden="true">↓</span>
            </button>
          </div>

          {/* LIVE TELEMETRY STRIP */}
          <div className="arc-telemetry-strip">
            <div className="arc-telemetry-item">
              <strong>{totalSubmissions > 0 ? animatedTotal : '—'}</strong>
              <span>Creations Shared</span>
            </div>
            <div className="arc-telemetry-divider" />
            <div className="arc-telemetry-item">
              <strong>7</strong>
              <span>Creative Disciplines</span>
            </div>
            <div className="arc-telemetry-divider" />
            <div className="arc-telemetry-item">
              <strong>{featuredPosts.length > 0 ? animatedFeatured : '—'}</strong>
              <span>Featured Works</span>
            </div>
          </div>
        </div>

        <div className="arc-hero-flank arc-hero-flank-right" aria-hidden="true">
          {HERO_IMAGES.map((src, idx) => {
            const rightIdx = (heroImgIdx + 2) % HERO_IMAGES.length
            return (
              <img
                key={src}
                src={src}
                alt=""
                aria-hidden={idx !== rightIdx}
                className={`arc-hero-flank-img ${
                  idx === rightIdx ? 'is-active' : ''
                }`}
              />
            )
          })}
        </div>
      </header>

      {/* ============================================================
          2. INTERACTIVE MARQUEE TICKER
         ============================================================ */}
      <div className="arc-marquee-band" aria-label="Creative disciplines ticker">
        <div className="arc-marquee-track">
          {[0, 1].map((dup) => (
            <div key={dup} className="arc-marquee-group" aria-hidden={dup === 1}>
              {CATEGORIES.map((cat) => (
                <Link
                  key={`${dup}-${cat.type}`}
                  to={`/category/${encodeURIComponent(cat.type)}`}
                  className="arc-marquee-item"
                >
                  <span className="arc-marquee-star">✦</span>
                  <span>{cat.title}</span>
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ============================================================
          3. EXPLORE THE ARCHIVE (PANORAMIC 3D CATEGORY CARD SCROLL)
         ============================================================ */}
      <section
        className="arc-studio-section"
        ref={studioRef}
        id="categories-studio"
        aria-label="Talent categories"
      >
        <div className="arc-studio-header" data-gsap-reveal>
          <div>
            <div className="arc-section-pill">• DISCIPLINES</div>
            <h2 className="arc-studio-title">Explore the Archive</h2>
            <p className="arc-studio-sub">
              Drag or scroll through our creative mediums to discover student creations.
            </p>
          </div>

          <Link to="/submit" className="arc-studio-submit-link">
            + Submit Entry
          </Link>
        </div>

        <div className="categories-showcase">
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
                CATEGORIES.map((category) => (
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
                        <p className="showcase-card-count">
                          {getCategoryCountLabel(category)}
                        </p>
                      </div>
                    </div>
                  </Link>
                ))
              )}
            </div>

            {/* BOTTOM CAROUSEL CONTROLS */}
            <div className="categories-controls">
              <div className="categories-arrows">
                <button
                  type="button"
                  className="categories-arrow-btn"
                  onClick={() => scrollCategorySlider(-1)}
                  aria-label="Previous categories"
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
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
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* INTERACTIVE CREATIVE SPARK PROMPT WIDGET */}
        <div className="arc-spark-bar" data-gsap-reveal>
          <div className="arc-spark-left">
            <span className="arc-spark-badge">✦ CREATIVE SPARK</span>
            <p className={`arc-spark-text ${promptFlipping ? 'is-flipping' : ''}`}>
              <strong>{activePrompt.category}:</strong> {activePrompt.prompt}
            </p>
          </div>

          <div className="arc-spark-actions">
            <button
              type="button"
              className="arc-spark-shuffle"
              onClick={handleNextPrompt}
            >
              Shuffle Prompt ↻
            </button>
            <Link to="/submit" className="arc-spark-go">
              Create Now →
            </Link>
          </div>
        </div>
      </section>

      {/* ============================================================
          4. CURATED FEATURED GALLERY (WARM CREAM #f5f2ed)
         ============================================================ */}
      {featuredPosts.length > 0 && (
        <section className="arc-featured-section" aria-label="Featured works">
          <div className="arc-featured-header" data-gsap-reveal>
            <div>
              <div className="arc-section-pill">• CURATED GALLERY</div>
              <h2>
                {featuredTab === 'automatic' && automaticPosts[0]?.featured_month
                  ? `Top Posts — ${automaticPosts[0].featured_month}`
                  : featuredTab === 'special'
                  ? 'Special Mentions'
                  : 'Featured & Top Works'}
              </h2>
              <p>
                Discover standout student creations selected by Academic Arc and
                celebrated by the community.
              </p>
            </div>

            {/* INTERACTIVE TAB SWITCHER */}
            <div className="arc-featured-tabs" role="tablist" aria-label="Featured collections">
              <button
                type="button"
                role="tab"
                aria-selected={featuredTab === 'all'}
                className={featuredTab === 'all' ? 'is-active' : ''}
                onClick={() => setFeaturedTab('all')}
              >
                All ({featuredPosts.length})
              </button>
              {specialPosts.length > 0 && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={featuredTab === 'special'}
                  className={featuredTab === 'special' ? 'is-active' : ''}
                  onClick={() => setFeaturedTab('special')}
                >
                  Special Mentions ({specialPosts.length})
                </button>
              )}
              {automaticPosts.length > 0 && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={featuredTab === 'automatic'}
                  className={featuredTab === 'automatic' ? 'is-active' : ''}
                  onClick={() => setFeaturedTab('automatic')}
                >
                  Top Posts ({automaticPosts.length})
                </button>
              )}
            </div>
          </div>

          {/* DISCIPLINE FILTER CHIPS */}
          {availableFeaturedTypes.length > 2 && (
            <div className="arc-filter-chips" data-gsap-reveal>
              {availableFeaturedTypes.map((type) => (
                <button
                  key={type}
                  type="button"
                  className={`arc-filter-chip ${
                    featuredTypeFilter === type ? 'is-active' : ''
                  }`}
                  onClick={() => setFeaturedTypeFilter(type)}
                >
                  {type}
                </button>
              ))}
            </div>
          )}

          {visibleFeaturedPosts.length > 0 ? (
            <div className="arc-featured-layout" data-gsap-reveal>
              {visibleFeaturedPosts.map((post, idx) => (
                <FeaturedCard
                  key={post.id}
                  post={post}
                  isSpotlight={idx === 0 && visibleFeaturedPosts.length > 2}
                  onCardClick={setSelectedSubmission}
                />
              ))}
            </div>
          ) : (
            <div className="arc-featured-empty">
              No featured works match this filter yet.
            </div>
          )}
        </section>
      )}

      {/* ============================================================
          5. EDITORIAL BLOG SECTION (#eae4db)
         ============================================================ */}
      <BlogSection />

      {/* SUBMISSION VIEWER POPUP MODAL */}
      {selectedSubmission && (
        <SubmissionModal
          submission={selectedSubmission}
          onClose={() => setSelectedSubmission(null)}
          onDelete={(id) => {
            setFeaturedPosts((prev) => prev.filter((p) => p.id !== id))
            setSelectedSubmission(null)
          }}
        />
      )}
    </div>
  )
}

export default Dashboard
