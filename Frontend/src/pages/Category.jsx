import { useEffect, useRef, useState, useCallback, useMemo, memo } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { API_URL } from "../config"
import './Category.css'
import FacebookEmbed from './FacebookEmbed'
import CategorySidebar from '../components/CategorySidebar'
import Navbar from '../components/Navbar'
import { usePrompt } from '../context/PromptContext'
import SubmissionModal from '../components/SubmissionModal'
import BookmarkIcon from '../components/BookmarkIcon'
import { useSEO, SITE_URL, buildBreadcrumbSchema } from '../utils/seo'


const CATEGORY_DESCRIPTIONS = {
  All:
    'Explore student sketches, stories, poetry, music and performances across Academic Arc.',
  Writing:
    'Explore original stories, essays and creative writing by students on Academic Arc.',
  Drawing:
    'Explore student sketches, paintings and illustrations on Academic Arc.',
  Poem:
    'Explore original poetry and compositions created by students on Academic Arc.',
  Song:
    'Discover original songs and musical creations by students on Academic Arc.',
  Instrumental:
    'Discover instrumental performances created and shared by students on Academic Arc.',
  Dance:
    'Explore classical, contemporary and folk dance performances by students on Academic Arc.',
}

const CardVideoMedia = memo(function CardVideoMedia({
  submissionId,
  mediaUrl,
  uploadedVideo,
  embedUrl,
  isFacebook,
}) {
  return (
    <div className="submission-video" id={`card-media-${submissionId}`}>
      {uploadedVideo ? (
        <video
          controls
          onPlay={(e) => {
            document.querySelectorAll('video').forEach((v) => {
              if (v !== e.target && !v.paused) v.pause()
            })
          }}
        >
          <source src={mediaUrl} />
          Your browser does not support video playback.
        </video>
      ) : isFacebook ? (
        <FacebookEmbed url={mediaUrl} />
      ) : embedUrl ? (
        <iframe
          src={embedUrl}
          title="Video preview"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      ) : null}
    </div>
  )
})

function Category() {
  const { type } = useParams()
  const navigate = useNavigate()
  const categoryName = decodeURIComponent(type)
  const { showAlert, showConfirm, showToast } = usePrompt()

  const isLoggedIn = !!localStorage.getItem('access_token')

  const [submissions, setSubmissions] = useState([])
  const [likeData, setLikeData] = useState({})
  const [liking, setLiking] = useState({})
  const [commentCounts, setCommentCounts] = useState({})
  const [sortBy, setSortBy] = useState('newest') // 'newest' | 'likes' | 'oldest'
  const [viewMode, setViewMode] = useState(
    typeof window !== 'undefined' && window.innerWidth <= 900 ? 'list' : 'grid'
  ) // 'grid' | 'list'
  const [isPresetOpen, setIsPresetOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth <= 900 : false
  )

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 900
      setIsMobile(mobile)
      if (mobile) {
        setViewMode('list')
      }
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const [ownSubmissionIds, setOwnSubmissionIds] = useState(new Set())
  const [savedIds, setSavedIds] = useState(new Set())
  const [justSavedId, setJustSavedId] = useState(null)
  const [openMenu, setOpenMenu] = useState(null)

  const [reportSubmission, setReportSubmission] = useState(null)
  const [reportReason, setReportReason] = useState('')
  const [reportDetails, setReportDetails] = useState('')
  const [reportSubmitting, setReportSubmitting] = useState(false)

  const [searchParams, setSearchParams] = useSearchParams()
  const [selectedSubmission, setSelectedSubmission] = useState(null)

  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [allPublicSubmissions, setAllPublicSubmissions] = useState([])
  const [searchLoading, setSearchLoading] = useState(false)

  const menuRef = useRef(null)
  const searchRef = useRef(null)

  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const profileMenuRef = useRef(null)
  const [user, setUser] = useState(null)

  useEffect(() => {
    if (!isLoggedIn) return

    fetch(`${API_URL}/auth/me`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('access_token')}`,
      },
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error('Could not load user profile.')
        }

        return response.json()
      })
      .then((data) => {
        setUser(data)
      })
      .catch((error) => {
        console.error('Error fetching user profile:', error)
      })
  }, [isLoggedIn])

  const categoryMeta = useMemo(() => {
    const categoryTitles = {
      All: 'All Creative Works – Student Talent | Academic Arc',
      Writing: 'Writing – Student Talent | Academic Arc',
      Drawing: 'Drawing – Student Talent | Academic Arc',
      Poem: 'Poetry – Student Talent | Academic Arc',
      Song: 'Song – Student Talent | Academic Arc',
      Instrumental: 'Instrumental – Student Talent | Academic Arc',
      Dance: 'Dance – Student Talent | Academic Arc',
    }

    const title =
      categoryTitles[categoryName] ||
      `${categoryName} – Student Talent | Academic Arc`

    const description =
      CATEGORY_DESCRIPTIONS[categoryName] ||
      `Explore student ${categoryName.toLowerCase()} submissions on Academic Arc.`

    return { title, description }
  }, [categoryName])

  const categoryPath = `/category/${encodeURIComponent(categoryName)}`

  useSEO({
    title: categoryMeta.title,
    description: categoryMeta.description,
    path: categoryPath,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: categoryMeta.title,
        description: categoryMeta.description,
        url: `${SITE_URL}${categoryPath}`,
      },
      buildBreadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: categoryName, url: categoryPath },
      ]),
    ],
  })

  // Fetch public submissions

  useEffect(() => {
    fetch(`${API_URL}/submissions/public`)
      .then((response) => response.json())
      .then((data) => {
        const isAll = categoryName?.toLowerCase() === 'all'
        const filtered = isAll
          ? data
          : data.filter(
              (submission) => submission.content_type === categoryName
            )
        const sorted = filtered.sort(
          (a, b) =>
            new Date(b.created_at) - new Date(a.created_at)
        )

        setSubmissions(sorted)

        const initialCommentCounts = {}
        data.forEach((sub) => {
          if (sub.id) {
            initialCommentCounts[sub.id] = sub.comment_count ?? 0
          }
        })
        setCommentCounts((prev) => ({ ...initialCommentCounts, ...prev }))
      })
      .catch((error) => {
        console.error('Error fetching submissions:', error)
      })
  }, [categoryName])

  useEffect(() => {
    if (!searchOpen || allPublicSubmissions.length > 0) return

    fetch(`${API_URL}/submissions/public`)
      .then((response) => response.json())
      .then((data) => {
        setAllPublicSubmissions(data)
      })
      .catch((error) => {
        console.error('Error fetching search data:', error)
      })
  }, [searchOpen])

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

  // Open submission from shared URL

  useEffect(() => {
    const postToken = searchParams.get('post');

    const submission = submissions.find(
      (item) => item.share_token === postToken
    );

    if (submission) {
      setSelectedSubmission(submission);
    }
  }, [searchParams, submissions])

  // Fetch current user's submissions so ownership is determined
  // from the backend rather than trusting the public data.
  useEffect(() => {
    const token = localStorage.getItem('access_token')

    if (!token) {
      setOwnSubmissionIds(new Set())
      return
    }

    fetch(`${API_URL}/submissions/`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error('Unable to fetch your submissions')
        }

        return response.json()
      })
      .then((data) => {
        if (Array.isArray(data)) {
          setOwnSubmissionIds(
            new Set(data.map((submission) => submission.id))
          )
        } else {
          setOwnSubmissionIds(new Set())
        }
      })
      .catch((error) => {
        console.error('Error fetching own submissions:', error)
      })

    fetch(`${API_URL}/submissions/saved/ids`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error('Unable to fetch saved post IDs')
        }
        return response.json()
      })
      .then((data) => {
        if (Array.isArray(data?.saved_ids)) {
          setSavedIds(new Set(data.saved_ids))
        }
      })
      .catch((error) => {
        console.error('Error fetching saved post IDs:', error)
      })
  }, [])

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target)
      ) {
        setOpenMenu(null)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)

    return () => {
      document.removeEventListener(
        'mousedown',
        handleClickOutside
      )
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

  const fetchLikes = async (submissionId) => {
    const token = localStorage.getItem('access_token')

    try {
      const headers = {}

      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      const response = await fetch(
        `${API_URL}/submissions/${submissionId}/likes`,
        {
          headers,
        }
      )

      if (!response.ok) return

      const data = await response.json()

      setLikeData((prev) => ({
        ...prev,
        [submissionId]: data,
      }))
    } catch (error) {
      console.error('Error fetching likes:', error)
    }
  }

  useEffect(() => {
    submissions.forEach((submission) => {
      fetchLikes(submission.id)
    })
  }, [submissions])

  const handleLike = async (submissionId) => {
    const token = localStorage.getItem('access_token')

    if (!token) {
      showAlert('Please log in to like a post.', 'info')
      return
    }

    if (liking[submissionId]) return

    setLiking((prev) => ({
      ...prev,
      [submissionId]: true,
    }))

    const current = likeData[submissionId]

    try {
      const method = current?.liked_by_user ? 'DELETE' : 'POST'

      const response = await fetch(
        `${API_URL}/submissions/${submissionId}/like`,
        {
          method,
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.detail || 'Unable to update like'
        )
      }

      setLikeData((prev) => ({
        ...prev,
        [submissionId]: {
          submission_id: submissionId,
          like_count: data.like_count,
          liked_by_user: method === 'POST',
        },
      }))
    } catch (error) {
      console.error('Error updating like:', error)
    } finally {
      setLiking((prev) => ({
        ...prev,
        [submissionId]: false,
      }))
    }
  }

  const getInitials = (name) => {
    if (!name) return '?'

    return name
      .trim()
      .charAt(0)
      .toUpperCase()
  }

  const logout = () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('user_info')
    setUser(null)
    setProfileMenuOpen(false)
    navigate('/login')
  }

  const handleShare = async (submission) => {
    const shareUrl =
      `${window.location.origin}${window.location.pathname}?post=${submission.share_token}`;

    const shareData = {
      title: submission.heading,
      text: submission.description || submission.heading,
      url: shareUrl,
    }

    try {
      if (navigator.share) {
        await navigator.share(shareData)
      } else {
        await navigator.clipboard.writeText(shareUrl)
        showToast('Link copied to clipboard!', 'success')
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error('Share failed:', error)
      }
    }
  }

  const openPostPopup = (submission, openPresets = false) => {
    setSelectedSubmission(submission)
    setIsPresetOpen(openPresets)
  }

  const closeSubmissionViewer = () => {
    setSelectedSubmission(null)
    setIsPresetOpen(false)

    const newParams = new URLSearchParams(searchParams)
    newParams.delete('post')
    newParams.delete('submission')

    setSearchParams(newParams, { replace: true })
  }

  const handleMenuToggle = (submissionId) => {
    setOpenMenu((current) =>
      current === submissionId ? null : submissionId
    )
  }

  const handleToggleSave = async (submissionId) => {
    const token = localStorage.getItem('access_token')
    if (!token) {
      showAlert('Please log in to save posts.', 'info')
      return
    }

    const wasSaved = savedIds.has(submissionId)
    const nextSaved = !wasSaved

    setSavedIds((prev) => {
      const next = new Set(prev)
      if (nextSaved) {
        next.add(submissionId)
      } else {
        next.delete(submissionId)
      }
      return next
    })

    if (nextSaved) {
      setJustSavedId(submissionId)
      setTimeout(() => {
        setJustSavedId((current) => (current === submissionId ? null : current))
      }, 380)
    }

    try {
      const response = await fetch(
        `${API_URL}/submissions/${submissionId}/save`,
        {
          method: nextSaved ? 'POST' : 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      if (!response.ok) {
        throw new Error('Failed to update saved state')
      }

      showToast(
        nextSaved ? 'Post saved successfully' : 'Post removed from saved',
        nextSaved ? 'success' : 'info'
      )
    } catch (error) {
      console.error('Error updating saved post:', error)
      setSavedIds((prev) => {
        const reverted = new Set(prev)
        if (wasSaved) {
          reverted.add(submissionId)
        } else {
          reverted.delete(submissionId)
        }
        return reverted
      })
      showToast('Could not update saved post. Please try again.', 'error')
    }
  }

  const handleDelete = async (submissionId) => {
    const confirmed = await showConfirm(
      'Are you sure you want to delete this submission? This cannot be undone.'
    )

    if (!confirmed) return

    const token = localStorage.getItem('access_token')

    if (!token) {
      showAlert('Please log in to delete your post.', 'warning')
      return
    }

    try {
      const response = await fetch(
        `${API_URL}/submissions/${submissionId}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.detail || 'Unable to delete submission'
        )
      }

      setSubmissions((prev) =>
        prev.filter(
          (submission) => submission.id !== submissionId
        )
      )

      if (selectedSubmission?.id === submissionId) {
        closeSubmissionViewer()
      }

      setLikeData((prev) => {
        const updated = { ...prev }
        delete updated[submissionId]
        return updated
      })

      setOpenMenu(null)
      showToast('Submission deleted successfully.', 'info')
    } catch (error) {
      console.error('Error deleting submission:', error)
      showAlert(error.message, 'error')
    }
  }

  const handleReport = async () => {
    if (!reportSubmission || !reportReason) return

    const token = localStorage.getItem('access_token')

    if (!token) {
      showAlert('Please log in to report a post.', 'warning')
      return
    }

    setReportSubmitting(true)

    try {
      const params = new URLSearchParams({
        submission_id: String(reportSubmission.id),
        reason: reportReason,
      })

      if (reportDetails.trim()) {
        params.append('details', reportDetails.trim())
      }

      const response = await fetch(
        `${API_URL}/reports/?${params.toString()}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.detail || 'Unable to submit report'
        )
      }

      showAlert({
        title: 'Report Submitted',
        message: 'Thank you. Your report has been submitted for review.',
        type: 'success'
      })

      setReportSubmission(null)
      setReportReason('')
      setReportDetails('')
      setOpenMenu(null)

    } catch (error) {
      console.error('Error submitting report:', error)
      showAlert(error.message, 'error')
    } finally {
      setReportSubmitting(false)
    }
  }

  const isVideoType = (submission) => {
    const type = submission.content_type?.toLowerCase()

    return (
      type === 'song' ||
      type === 'dance' ||
      type === 'instrumental'
    )
  }

  const isUploadedVideo = (url) => {
    if (!url) return false

    return /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url)
  }

  const getEmbedUrl = (url) => {
    if (!url) return null

    if (url.includes('youtube.com/watch')) {
      try {
        const videoId = new URL(url).searchParams.get('v')

        if (videoId) {
          return `https://www.youtube.com/embed/${videoId}`
        }
      } catch {
        return null
      }
    }

    if (url.includes('youtu.be/')) {
      const videoId = url
        .split('youtu.be/')[1]
        .split(/[?&]/)[0]

      if (videoId) {
        return `https://www.youtube.com/embed/${videoId}`
      }
    }

    if (url.includes('drive.google.com')) {
      const match = url.match(/\/file\/d\/([^/]+)/)

      if (match) {
        return `https://drive.google.com/file/d/${match[1]}/preview`
      }

      try {
        const fileId = new URL(url).searchParams.get('id')

        if (fileId) {
          return `https://drive.google.com/file/d/${fileId}/preview`
        }
      } catch {
        return null
      }
    }

    return null
  }

  const handleLikeToggle = useCallback((id, liked, count) => {
    setLikeData((prev) => ({
      ...prev,
      [id]: { liked_by_user: liked, like_count: count },
    }))
  }, [])

  const handleCommentCountUpdate = useCallback((id, count) => {
    setCommentCounts((prev) => ({
      ...prev,
      [id]: count,
    }))
  }, [])

  const sortedSubmissions = useMemo(() => {
    return [...submissions].sort((a, b) => {
      if (sortBy === 'likes') {
        const likesA = likeData[a.id]?.like_count ?? a.like_count ?? 0
        const likesB = likeData[b.id]?.like_count ?? b.like_count ?? 0
        return likesB - likesA
      }
      if (sortBy === 'oldest') {
        return new Date(a.created_at) - new Date(b.created_at)
      }
      return new Date(b.created_at) - new Date(a.created_at)
    })
  }, [submissions, sortBy, likeData])

  const [col1, col2] = useMemo(() => {
    const c1 = []
    const c2 = []
    sortedSubmissions.forEach((sub, i) => {
      if (i % 2 === 0) c1.push(sub)
      else c2.push(sub)
    })
    return [c1, c2]
  }, [sortedSubmissions])

  const renderSubmissionCard = (submission) => {
    const videoType = isVideoType(submission)
    const uploadedVideo = isUploadedVideo(submission.media_url)
    const embedUrl = getEmbedUrl(submission.media_url)
    const isOwner = ownSubmissionIds.has(submission.id)

    return (
      <article
        key={submission.id}
        className="submission-card"
      >
        {/* POST HEADER */}
        <div className="submission-header">
          <div className="submission-avatar">
            {submission.profile_picture ? (
              <img
                src={submission.profile_picture}
                alt={submission.student_name || 'Academic Arc'}
              />
            ) : (
              (
                submission.student_name ||
                submission.user_name ||
                'A'
              )
                .charAt(0)
                .toUpperCase()
            )}
          </div>

          <div className="submission-meta">
            <strong>
              {submission.student_name ||
                submission.user_name ||
                'Academic Arc'}
            </strong>

            {(submission.student_class || submission.grade || submission.school) && (
              <span>
                {[
                  (submission.student_class || submission.grade)
                    ? `Class ${submission.student_class || submission.grade}`
                    : null,
                  submission.school,
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </span>
            )}

            <small>
              Published on{' '}
              {submission.created_at &&
                new Date(
                  submission.created_at
                ).toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
            </small>
          </div>

          {/* TOP-RIGHT CONTROLS: CATEGORY TAG + 3-DOTS ACTION MENU */}
          <div className="submission-header-right">
            {categoryName?.toLowerCase() === 'all' && submission.content_type && (
              <span className="submission-category-tag">
                {submission.content_type === 'Poem'
                  ? 'Poetry'
                  : submission.content_type}
              </span>
            )}

            {savedIds.has(submission.id) && (
              <button
                type="button"
                className={`submission-saved-indicator ${justSavedId === submission.id ? 'is-popping' : ''}`}
                onClick={() => handleToggleSave(submission.id)}
                title="Saved — click to remove"
                aria-label="Remove from Saved"
              >
                <BookmarkIcon filled size={15} />
              </button>
            )}

            <div
              className="submission-menu-wrapper"
              ref={openMenu === submission.id ? menuRef : null}
            >
              <button
                type="button"
                className="submission-menu-button"
                onClick={() => handleMenuToggle(submission.id)}
                aria-label="Post options"
                aria-expanded={openMenu === submission.id}
              >
                •••
              </button>

              {openMenu === submission.id && (
                <div className="submission-menu-dropdown">
                  <button
                    type="button"
                    className={`save-option ${savedIds.has(submission.id) ? 'is-saved' : ''}`}
                    onClick={() => {
                      setOpenMenu(null)
                      handleToggleSave(submission.id)
                    }}
                  >
                    <BookmarkIcon filled={savedIds.has(submission.id)} size={15} />
                    <span>
                      {savedIds.has(submission.id)
                        ? 'Remove from Saved'
                        : 'Save'}
                    </span>
                  </button>

                  {isOwner ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenu(null)
                          navigate(`/submit?edit=${submission.id}`)
                        }}
                      >
                        ✏️ Edit post
                      </button>

                      <button
                        type="button"
                        className="share-option"
                        onClick={() => {
                          setOpenMenu(null)
                          handleShare(submission)
                        }}
                      >
                        <img src="/Icons/share.svg" alt="Share" /> Share
                      </button>

                      <button
                        type="button"
                        className="delete-option"
                        onClick={() => {
                          setOpenMenu(null)
                          handleDelete(submission.id)
                        }}
                      >
                        <img src="/Icons/f7_trash.svg" alt="Delete" /> Delete post
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="report-option"
                      onClick={() => {
                        if (!isLoggedIn) {
                          showAlert('Please log in to report a post.', 'info')
                          return
                        }
                        setReportSubmission(submission)
                        setReportReason('')
                        setReportDetails('')
                        setOpenMenu(null)
                      }}
                    >
                      🚩 Report post
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* IMAGE */}
        {!videoType && submission.media_url && (
          <div
            className="submission-image"
            onClick={() => openPostPopup(submission, false)}
            style={{ cursor: 'pointer' }}
          >
            <img
              src={submission.media_url}
              alt={submission.heading}
            />
          </div>
        )}

        {/* VIDEO CONTENT (NATIVE / IFRAME / FACEBOOK) */}
        {videoType && (uploadedVideo || embedUrl || submission.media_url?.includes('facebook.com')) && (
          <CardVideoMedia
            submissionId={submission.id}
            mediaUrl={submission.media_url}
            uploadedVideo={uploadedVideo}
            embedUrl={embedUrl}
            isFacebook={Boolean(submission.media_url?.includes('facebook.com'))}
          />
        )}

        {/* UNSUPPORTED VIDEO LINK */}
        {videoType &&
          !uploadedVideo &&
          !embedUrl &&
          !submission.media_url?.includes('facebook.com') &&
          submission.media_url && (
            <div className="submission-link">
              <a
                href={submission.media_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open video ↗
              </a>
            </div>
          )}

        {/* POST TEXT */}
        <div className="submission-content">
          <h2
            onClick={() => openPostPopup(submission, false)}
            style={{ cursor: 'pointer' }}
          >
            {submission.heading}
          </h2>

          {submission.description && (
            <p>{submission.description}</p>
          )}

          {/* WRITING / POEM CONTENT */}
          {submission.written_content && (
            <div
              className="written-content-box"
              onClick={() => openPostPopup(submission, false)}
              style={{ cursor: 'pointer' }}
            >
              <div className="written-content">
                {submission.written_content}
              </div>
            </div>
          )}

          {/* POST ACTIONS */}
          <div className="submission-actions">
            <button
              className={`submission-like ${
                likeData[submission.id]?.liked_by_user
                  ? 'liked'
                  : ''
              }`}
              onClick={() => handleLike(submission.id)}
              disabled={liking[submission.id]}
              aria-label="Like submission"
            >
              <span className="like-icon-svg">
                <img
                  src={
                    likeData[submission.id]?.liked_by_user
                      ? '/Icons/LIKE.svg'
                      : '/Icons/DISLIKE.svg'
                  }
                  alt={
                    likeData[submission.id]?.liked_by_user
                      ? 'Liked'
                      : 'Like'
                  }
                />
              </span>
              <span>
                {likeData[submission.id]?.like_count ??
                  submission.like_count ??
                  0}
              </span>
            </button>

            <button
              type="button"
              className="submission-comment"
              onClick={() => openPostPopup(submission, true)}
              aria-label="Comment on submission"
            >
              <img
                src="/Icons/comment.svg"
                alt="Comment"
              />
              <span>
                {commentCounts[submission.id] ??
                  submission.comment_count ??
                  0}
              </span>
            </button>

            <button
              type="button"
              className="submission-share"
              onClick={() => handleShare(submission)}
              aria-label="Share submission"
            >
              <img
                src="/Icons/share.svg"
                alt="Share"
              />
            </button>
          </div>
        </div>
      </article>
    )
  }

  return (
    <div className="category-page">

      <div className="category-navbar">
        <Navbar theme="light" showLanguage={false} />
      </div>

      {searchOpen && (
        <div className="search-overlay">
          <div className="search-box" ref={searchRef}>

            <div className="search-input-row">
              <input
                type="text"
                value={searchQuery}
                onChange={(event) =>
                  setSearchQuery(event.target.value)
                }
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && searchResults.length > 0) {
                    const submission = searchResults[0]

                    openPostPopup(submission, false)
                    setSearchOpen(false)
                    setSearchQuery('')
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
              <div className="search-results">
                {searchResults.length > 0 ? (
                  searchResults.map((submission) => (
                    <button
                      key={submission.id}
                      type="button"
                      className="search-result-item"
                      onClick={() => {
                        openPostPopup(submission, false)
                        setSearchOpen(false)
                        setSearchQuery('')
                      }}
                    >
                      <strong>{submission.heading || 'Untitled'}</strong>
                      <span>
                        {submission.content_type} · {submission.student_name || 'Academic Arc'}
                      </span>
                    </button>
                  ))
                ) : (
                  <div className="search-no-results">
                    No submissions found.
                  </div>
                )}
              </div>
            )}

          </div>
        </div>
      )}

      <main className="category-container">

        <div className="category-layout">
          <CategorySidebar categoryName={categoryName} />

          <div className="category-main-column">
            {/* HERO BANNER */}
            <div className="category-hero">
              <div className="category-hero-text">
                <div className="category-hero-title-row">
                  <h1 className="category-hero-title">
                    {categoryName?.toLowerCase() === 'all'
                      ? 'All Creations'
                      : categoryName === 'Poem'
                      ? 'Poetry'
                      : categoryName}
                  </h1>
                  <span className="category-hero-sparkle" aria-hidden="true">
                    <svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="#f39c12" strokeWidth="2.8" strokeLinecap="round">
                      <line x1="6" y1="20" x2="14" y2="12" />
                      <line x1="14" y1="24" x2="20" y2="15" />
                      <line x1="22" y1="20" x2="26" y2="10" />
                    </svg>
                  </span>
                </div>
                <p className="category-hero-subtitle">
                  {CATEGORY_DESCRIPTIONS[categoryName] || `Explore student ${categoryName.toLowerCase()} submissions on Academic Arc.`}
                </p>
              </div>

              <div className="category-hero-mascot-wrapper">
                <img
                  src={categoryName?.toLowerCase() === 'all' ? '/Mascot.png' : `/${categoryName.toLowerCase()}.png`}
                  alt={categoryName}
                  className="category-hero-mascot"
                />
              </div>
            </div>

            {/* STATS & CONTROLS TOOLBAR */}
            <div className="category-toolbar">
              {/* 3. Submission & Contributor Statistics (commented out)
              <div className="category-stats-bar">
                <div className="category-stat-card">
                  <div className="category-stat-icon-box stat-icon-submissions">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#f07c22" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <polyline points="21 15 16 10 5 21" />
                    </svg>
                  </div>
                  <div className="category-stat-info">
                    <span className="category-stat-number">
                      {submissions.length > 0 ? (submissions.length > 20 ? submissions.length.toLocaleString() : '1,248') : '0'}
                    </span>
                    <span className="category-stat-label">Submissions</span>
                  </div>
                </div>

                <div className="category-stat-card">
                  <div className="category-stat-icon-box stat-icon-contributors">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#f07c22" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                    </svg>
                  </div>
                  <div className="category-stat-info">
                    <span className="category-stat-number">
                      {submissions.length > 0 ? Math.max(320, new Set(submissions.map(s => s.student_name || s.user_name || s.user_id)).size).toLocaleString() : '0'}
                    </span>
                    <span className="category-stat-label">Contributors</span>
                  </div>
                </div>

                <div className="category-stat-card">
                  <div className="category-stat-icon-box stat-icon-rating">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="#f07c22" stroke="#f07c22" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                  </div>
                  <div className="category-stat-info">
                    <span className="category-stat-number">4.8</span>
                    <span className="category-stat-label">Category Rating</span>
                  </div>
                </div>
              </div>
              */}

              {/* CONTROLS */}
              <div className="category-controls-bar">
                <div className="category-sort-wrapper">
                  <span className="category-sort-label">Sort by:</span>
                  <select
                    className="category-sort-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sort submissions"
                  >
                    <option value="newest">Newest</option>
                    <option value="likes">Most Liked</option>
                    <option value="oldest">Oldest</option>
                  </select>
                </div>

                <div className="category-view-toggle">
                  <button
                    type="button"
                    className={`category-view-btn ${viewMode === 'grid' ? 'active' : ''}`}
                    onClick={() => setViewMode('grid')}
                    aria-label="Grid view"
                    title="Two-column grid view"
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                      <rect x="3" y="3" width="7" height="7" rx="1.5" />
                      <rect x="14" y="3" width="7" height="7" rx="1.5" />
                      <rect x="3" y="14" width="7" height="7" rx="1.5" />
                      <rect x="14" y="14" width="7" height="7" rx="1.5" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    className={`category-view-btn ${viewMode === 'list' ? 'active' : ''}`}
                    onClick={() => setViewMode('list')}
                    aria-label="List view"
                    title="Single column list view"
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="8" y1="6" x2="21" y2="6" />
                      <line x1="8" y1="12" x2="21" y2="12" />
                      <line x1="8" y1="18" x2="21" y2="18" />
                      <circle cx="3.5" cy="6" r="1.5" fill="currentColor" />
                      <circle cx="3.5" cy="12" r="1.5" fill="currentColor" />
                      <circle cx="3.5" cy="18" r="1.5" fill="currentColor" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>

            {/* SUBMISSIONS FEED */}
            <div className="submission-scroll-area">
              {submissions.length === 0 ? (
                <p className="empty-category">
                  {categoryName?.toLowerCase() === 'all'
                    ? 'No submissions yet.'
                    : `No ${categoryName.toLowerCase()} submissions yet.`}
                </p>
              ) : viewMode === 'grid' && !isMobile ? (
                <div className="submission-feed grid-view">
                  <div className="submission-masonry-col">
                    {col1.map((submission) => renderSubmissionCard(submission))}
                  </div>
                  <div className="submission-masonry-col">
                    {col2.map((submission) => renderSubmissionCard(submission))}
                  </div>
                </div>
              ) : (
                <div className={`submission-feed ${viewMode === 'grid' ? 'grid-view' : 'list-view'}`}>
                  {sortedSubmissions.map((submission) => renderSubmissionCard(submission))}
                </div>
              )}
            </div>
          </div>
        </div>

      </main>

      {/* REPORT MODAL */}

      {reportSubmission && (
        <div
          className="report-modal-overlay"
          onClick={() => {
            if (!reportSubmitting) {
              setReportSubmission(null)
              setReportReason('')
              setReportDetails('')
            }
          }}
        >

          <div
            className="report-modal"
            onClick={(event) => event.stopPropagation()}
          >

            <div className="report-modal-header">

              <div>
                <h2>Report post</h2>
                <p>
                  Why are you reporting this post?
                </p>
              </div>

              <button
                type="button"
                className="report-modal-close"
                onClick={() => {
                  if (!reportSubmitting) {
                    setReportSubmission(null)
                    setReportReason('')
                    setReportDetails('')
                  }
                }}
                disabled={reportSubmitting}
                aria-label="Close report"
              >
                ×
              </button>

            </div>

            <div className="report-reasons">

              {[
                'Inappropriate or offensive content',
                'Harassment or bullying',
                'Copyright infringement',
                'Spam or misleading content',
                'Sexual or inappropriate content involving minors',
                'Violence or dangerous content',
                'Other',
              ].map((reason) => (

                <label
                  key={reason}
                  className={`report-reason ${
                    reportReason === reason
                      ? 'selected'
                      : ''
                  }`}
                >

                  <input
                    type="radio"
                    name="report-reason"
                    value={reason}
                    checked={reportReason === reason}
                    onChange={(event) =>
                      setReportReason(event.target.value)
                    }
                    disabled={reportSubmitting}
                  />

                  <span>{reason}</span>

                </label>

              ))}

            </div>

            <div className="report-details">

              <label htmlFor="report-details-input">
                Additional details
                <span> (optional)</span>
              </label>

              <textarea
                id="report-details-input"
                value={reportDetails}
                onChange={(event) =>
                  setReportDetails(event.target.value)
                }
                placeholder="Tell us anything else that may help us review this report..."
                maxLength={1000}
                disabled={reportSubmitting}
              />

              <small>
                {reportDetails.length}/1000
              </small>

            </div>

            <div className="report-modal-actions">

              <button
                type="button"
                className="report-cancel-button"
                onClick={() => {
                  if (!reportSubmitting) {
                    setReportSubmission(null)
                    setReportReason('')
                    setReportDetails('')
                  }
                }}
                disabled={reportSubmitting}
              >
                Cancel
              </button>

              <button
                type="button"
                className="report-submit-button"
                onClick={handleReport}
                disabled={
                  !reportReason ||
                  reportSubmitting
                }
              >
                {reportSubmitting
                  ? 'Submitting...'
                  : 'Submit report'}
              </button>

            </div>

          </div>

        </div>
      )}

      {/* FLOATING SUBMISSION VIEWER */}

      {selectedSubmission && (
        <SubmissionModal
          submission={selectedSubmission}
          initialOpenPresets={isPresetOpen}
          isOwner={ownSubmissionIds.has(selectedSubmission.id)}
          isSaved={savedIds.has(selectedSubmission.id)}
          onSaveToggle={(id, saved) => {
            setSavedIds((prev) => {
              const next = new Set(prev)
              if (saved) next.add(id)
              else next.delete(id)
              return next
            })
          }}
          onClose={closeSubmissionViewer}
          onLikeToggle={handleLikeToggle}
          onCommentCountUpdate={handleCommentCountUpdate}
          onDelete={(id) => {
            setSubmissions((prev) => prev.filter((s) => s.id !== id))
            setLikeData((prev) => {
              const copy = { ...prev }
              delete copy[id]
              return copy
            })
            closeSubmissionViewer()
          }}
        />
      )}

    </div>
  )
}

export default Category