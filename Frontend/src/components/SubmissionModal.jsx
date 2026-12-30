import { useEffect, useLayoutEffect, useState, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { API_URL } from '../config'
import FacebookEmbed from '../pages/FacebookEmbed'
import { usePrompt } from '../context/PromptContext'
import BookmarkIcon from './BookmarkIcon'
import './SubmissionModal.css'

// Comment presets categories & templates
const COMMENT_PRESETS = {
  positive: [
    'Amazing work! Loved the creativity here.',
    'Brilliant effort, keep up the fantastic work!',
    'So inspiring! Truly exceptional talent.',
    'Beautifully done, this really made my day!',
    'Outstanding presentation and great attention to detail!',
  ],
  satisfactory: [
    'Good effort, keep practicing!',
    'Nice attempt, you are definitely on the right track.',
    'Well done! Looking forward to seeing your next piece.',
    'Good work! Practice will make it even better.',
  ],
  motivating: [
    'Good attempt, keep practicing and you will get better!',
    'Every mistake is a stepping stone to mastery. Keep pushing!',
    'Unique idea! With a little more polish, it will shine.',
    'Keep trying, persistence leads to greatness!',
    'Never give up, you learn something new with every attempt!',
  ],
}

const PRESET_CATEGORIES = [
  { id: 'positive', label: 'Positive', icon: '🌟' },
  { id: 'satisfactory', label: 'Satisfactory', icon: '👍' },
  { id: 'motivating', label: 'Negative (Motivating)', icon: '💪' },
]

const REPORT_REASONS = [
  'Inappropriate or offensive content',
  'Harassment or bullying',
  'Copyright infringement',
  'Spam or misleading content',
  'Sexual or inappropriate content involving minors',
  'Violence or dangerous content',
  'Other',
]

const getCategoryBadge = (cat) => {
  if (cat === 'positive') return { label: 'Positive', icon: '🌟', className: 'pill-positive' }
  if (cat === 'satisfactory') return { label: 'Satisfactory', icon: '👍', className: 'pill-satisfactory' }
  return { label: 'Motivating', icon: '💪', className: 'pill-motivating' }
}

const formatCommentTime = (dateStr) => {
  if (!dateStr) return ''
  let isoStr = typeof dateStr === 'string' ? dateStr.trim() : ''
  if (isoStr && !isoStr.endsWith('Z') && !/[+-]\d{2}:\d{2}$/.test(isoStr)) {
    isoStr += 'Z'
  }
  const date = new Date(isoStr)
  const now = new Date()
  const diffSec = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000))
  if (diffSec < 60) return 'Just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHours = Math.floor(diffMin / 60)
  if (diffHours < 24) return `${diffHours}h ago`
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays < 7) return `${diffDays}d ago`
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

const isUploadedVideo = (url) => {
  if (!url) return false
  const clean = url.split('?')[0].toLowerCase()
  return (
    clean.endsWith('.mp4') ||
    clean.endsWith('.webm') ||
    clean.endsWith('.ogg') ||
    clean.endsWith('.mov') ||
    (clean.includes('/storage/v1/object/public/') &&
      !clean.endsWith('.jpg') &&
      !clean.endsWith('.jpeg') &&
      !clean.endsWith('.png') &&
      !clean.endsWith('.webp') &&
      !clean.endsWith('.gif'))
  )
}

const getEmbedUrl = (url) => {
  if (!url) return null
  try {
    const u = new URL(url)
    if (u.hostname.includes('youtube.com')) {
      if (u.pathname.includes('/shorts/')) {
        return `https://www.youtube.com/embed/${u.pathname.split('/shorts/')[1]}`
      }
      const v = u.searchParams.get('v')
      return v ? `https://www.youtube.com/embed/${v}` : null
    }
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.replace('/', '')
      return id ? `https://www.youtube.com/embed/${id}` : null
    }
    if (u.hostname.includes('vimeo.com')) {
      const id = u.pathname.replace('/', '')
      return id ? `https://player.vimeo.com/video/${id}` : null
    }
    if (u.hostname.includes('drive.google.com')) {
      if (url.includes('/preview')) return url
      const match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/)
      return match ? `https://drive.google.com/file/d/${match[1]}/preview` : null
    }
  } catch {
    return null
  }
  return null
}

function SubmissionModal({
  submission,
  onClose,
  onLikeToggle,
  onCommentCountUpdate,
  onDelete,
  isOwner,
  isSaved: isSavedProp,
  onSaveToggle,
  initialOpenPresets = false,
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const { showConfirm, showToast, showAlert } = usePrompt()

  const token = localStorage.getItem('access_token')
  const isLoggedIn = !!token

  let currentUser = null
  try {
    const saved = localStorage.getItem('user_info')
    if (saved) currentUser = JSON.parse(saved)
  } catch {
    currentUser = null
  }

  // 3-dots Menu & Report states
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const [mobileActiveTab, setMobileActiveTab] = useState('content') // 'content' | 'comments'
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  )

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])
  const [reportModalOpen, setReportModalOpen] = useState(false)
  const [reportReason, setReportReason] = useState('')
  const [reportDetails, setReportDetails] = useState('')
  const [reportSubmitting, setReportSubmitting] = useState(false)

  // Likes state
  const [likeState, setLikeState] = useState({
    liked_by_user: false,
    like_count: submission?.like_count || 0,
  })
  const [liking, setLiking] = useState(false)
  const [isSaved, setIsSaved] = useState(Boolean(isSavedProp ?? submission?.is_saved))
  const [savingPost, setSavingPost] = useState(false)

  useEffect(() => {
    if (typeof isSavedProp === 'boolean') {
      setIsSaved(isSavedProp)
    }
  }, [isSavedProp])

  useEffect(() => {
    if (typeof isSavedProp === 'boolean' || !token || !submission?.id) return
    let isMounted = true
    fetch(`${API_URL}/submissions/saved/ids`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isMounted && Array.isArray(data?.saved_ids)) {
          setIsSaved(data.saved_ids.includes(submission.id))
        }
      })
      .catch(() => {})
    return () => {
      isMounted = false
    }
  }, [isSavedProp, submission?.id, token])

  const handleToggleSave = async () => {
    if (!isLoggedIn) {
      showAlert('Please log in to save posts.', 'info')
      return
    }
    if (savingPost || !submission?.id) return

    const wasSaved = isSaved
    const nextSaved = !wasSaved
    setIsSaved(nextSaved)
    setSavingPost(true)

    try {
      const response = await fetch(`${API_URL}/submissions/${submission.id}/save`, {
        method: nextSaved ? 'POST' : 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!response.ok) throw new Error('Failed to update saved state')

      onSaveToggle?.(submission.id, nextSaved)
      showToast(
        nextSaved ? 'Post saved successfully' : 'Post removed from saved',
        nextSaved ? 'success' : 'info'
      )
    } catch (err) {
      console.error('Save error:', err)
      setIsSaved(wasSaved)
      showToast('Could not update saved post. Please try again.', 'error')
    } finally {
      setSavingPost(false)
    }
  }

  // Comments state
  const [comments, setComments] = useState([])
  const [commentsLoading, setCommentsLoading] = useState(true)
  const [isPresetOpen, setIsPresetOpen] = useState(initialOpenPresets)
  const [activePresetCategory, setActivePresetCategory] = useState('positive')
  const [selectedPreset, setSelectedPreset] = useState('')
  const [submittingComment, setSubmittingComment] = useState(false)

  // Media continuation from card to popup
  const desktopMediaSlotRef = useRef(null)
  const mobileMediaSlotRef = useRef(null)
  const borrowedNodeRef = useRef(null)
  const originalSlotRef = useRef(null)

  const [hasBorrowedMedia] = useState(() => {
    if (typeof document === 'undefined') return false
    const slot = document.getElementById(`card-media-${submission.id}`)
    return Boolean(slot && slot.firstElementChild)
  })

  useLayoutEffect(() => {
    const cardSlot = document.getElementById(`card-media-${submission.id}`)
    const targetSlot = isMobile ? mobileMediaSlotRef.current : desktopMediaSlotRef.current

    if (cardSlot && cardSlot.firstElementChild && targetSlot) {
      const mediaEl = cardSlot.firstElementChild
      borrowedNodeRef.current = mediaEl
      originalSlotRef.current = cardSlot

      try {
        if (typeof targetSlot.moveBefore === 'function') {
          targetSlot.moveBefore(mediaEl, null)
        } else {
          targetSlot.appendChild(mediaEl)
        }
      } catch (err) {
        targetSlot.appendChild(mediaEl)
      }

      // If it is a native video, ensure playback continues without stopping
      const v = mediaEl.tagName === 'VIDEO' ? mediaEl : mediaEl.querySelector('video')
      if (v && !v.paused) {
        v.play().catch(() => {})
      }
    }

    return () => {
      if (borrowedNodeRef.current && originalSlotRef.current) {
        const node = borrowedNodeRef.current
        const slot = originalSlotRef.current
        try {
          if (typeof slot.moveBefore === 'function') {
            slot.moveBefore(node, null)
          } else {
            slot.appendChild(node)
          }
        } catch (err) {
          try {
            slot.appendChild(node)
          } catch (_) {}
        }
        borrowedNodeRef.current = null
        originalSlotRef.current = null
      }
    }
  }, [submission.id, isMobile])

  // Keep callback references stable across parent re-renders to prevent effect loops
  const onCommentCountUpdateRef = useRef(onCommentCountUpdate)
  useEffect(() => {
    onCommentCountUpdateRef.current = onCommentCountUpdate
  }, [onCommentCountUpdate])

  const onLikeToggleRef = useRef(onLikeToggle)
  useEffect(() => {
    onLikeToggleRef.current = onLikeToggle
  }, [onLikeToggle])

  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  // Lock body scroll and handle Escape key
  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCloseRef.current?.()
      }
    }
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  // Fetch likes on mount
  useEffect(() => {
    if (!submission?.id) return

    let isMounted = true
    const fetchLikes = async () => {
      try {
        const response = await fetch(`${API_URL}/submissions/${submission.id}/likes`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        if (!response.ok) return
        const data = await response.json()
        if (isMounted) {
          setLikeState({
            liked_by_user: data.liked_by_user,
            like_count: data.like_count,
          })
        }
      } catch (err) {
        console.error('Error fetching likes:', err)
      }
    }

    fetchLikes()
    return () => {
      isMounted = false
    }
  }, [submission?.id, token])

  // Fetch comments on mount
  useEffect(() => {
    if (!submission?.id) return

    let isMounted = true
    const fetchComments = async () => {
      setCommentsLoading(true)
      try {
        const response = await fetch(`${API_URL}/submissions/${submission.id}/comments`)
        if (response.ok) {
          const data = await response.json()
          if (isMounted) {
            setComments(data.comments || [])
            if (onCommentCountUpdateRef.current) {
              onCommentCountUpdateRef.current(submission.id, data.count ?? (data.comments || []).length)
            }
          }
        }
      } catch (err) {
        console.error('Error loading comments:', err)
      } finally {
        if (isMounted) setCommentsLoading(false)
      }
    }

    fetchComments()
    return () => {
      isMounted = false
    }
  }, [submission?.id])

  // Like toggle handler
  const handleLike = async () => {
    if (!isLoggedIn) {
      showAlert('Please log in to like a post.', 'info')
      return
    }

    if (liking) return
    setLiking(true)

    const method = likeState.liked_by_user ? 'DELETE' : 'POST'
    try {
      const response = await fetch(`${API_URL}/submissions/${submission.id}/like`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (!response.ok) throw new Error('Failed to update like status')

      const data = await response.json()
      const newLiked = data.liked
      const newCount = data.like_count

      setLikeState({
        liked_by_user: newLiked,
        like_count: newCount,
      })

      if (onLikeToggleRef.current) {
        onLikeToggleRef.current(submission.id, newLiked, newCount)
      }
    } catch (err) {
      console.error('Like error:', err)
      showToast('Could not update like. Please try again.', 'error')
    } finally {
      setLiking(false)
    }
  }

  // Share handler
  const handleShare = async () => {
    const shareUrl = submission.share_token
      ? `${window.location.origin}/category/${encodeURIComponent(submission.content_type || 'Art')}?post=${submission.share_token}`
      : window.location.href

    const shareData = {
      title: `${submission.heading} - Academic Arc`,
      text: submission.description || `Check out ${submission.student_name || 'this student'}'s work on Academic Arc!`,
      url: shareUrl,
    }

    try {
      if (navigator.share) {
        await navigator.share(shareData)
      } else {
        await navigator.clipboard.writeText(shareUrl)
        showToast('Link copied to clipboard!', 'success')
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Share error:', err)
      }
    }
  }

  // Post comment handler
  const handlePostComment = async () => {
    if (!selectedPreset) return
    if (!isLoggedIn) {
      showToast('Please sign in to post a comment.', 'error')
      return
    }

    setSubmittingComment(true)
    try {
      const response = await fetch(`${API_URL}/submissions/${submission.id}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          category: activePresetCategory,
          comment_text: selectedPreset,
        }),
      })

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}))
        throw new Error(errData.detail || 'Could not post comment.')
      }

      const data = await response.json()
      showToast('Comment posted successfully!', 'success')

      setComments((prev) => [data.comment, ...prev])
      setSelectedPreset('')
      setIsPresetOpen(false)

      if (onCommentCountUpdateRef.current) {
        onCommentCountUpdateRef.current(submission.id, data.count)
      }
    } catch (err) {
      console.error('Error posting comment:', err)
      showToast(err.message || 'Failed to post comment.', 'error')
    } finally {
      setSubmittingComment(false)
    }
  }

  // Delete comment handler
  const handleDeleteComment = async (commentId) => {
    const confirmed = await showConfirm(
      'Are you sure you want to delete this comment?',
      'Delete Comment',
      'Delete',
      'Cancel'
    )
    if (!confirmed) return

    try {
      const response = await fetch(
        `${API_URL}/submissions/${submission.id}/comments/${commentId}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}))
        throw new Error(errData.detail || 'Could not delete comment.')
      }

      const data = await response.json()
      showToast('Comment deleted.', 'info')

      setComments((prev) => prev.filter((c) => c.id !== commentId))

      if (onCommentCountUpdateRef.current) {
        onCommentCountUpdateRef.current(submission.id, data.count)
      }
    } catch (err) {
      console.error('Error deleting comment:', err)
      showToast(err.message || 'Failed to delete comment.', 'error')
    }
  }

  // Close dropdown on click outside
  useEffect(() => {
    const handleMenuOutsideClick = (e) => {
      if (!e.target.closest('.submission-viewer-menu-wrapper')) {
        setMenuOpen(false)
      }
    }
    if (menuOpen) {
      document.addEventListener('mousedown', handleMenuOutsideClick)
    }
    return () => {
      document.removeEventListener('mousedown', handleMenuOutsideClick)
    }
  }, [menuOpen])

  // Delete post handler
  const handleDeletePost = async () => {
    const confirmed = await showConfirm(
      'Are you sure you want to delete this submission? This cannot be undone.',
      'Delete Submission',
      'Delete',
      'Cancel'
    )
    if (!confirmed) return

    if (!token) {
      showAlert('Please log in to delete your post.', 'warning')
      return
    }

    try {
      const response = await fetch(`${API_URL}/submissions/${submission.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.detail || 'Unable to delete submission')
      }

      showToast('Submission deleted successfully.', 'info')
      if (onDelete) {
        onDelete(submission.id)
      }
      onClose()
    } catch (err) {
      console.error('Error deleting submission:', err)
      showAlert(err.message, 'error')
    }
  }

  // Report post handler
  const handleReportSubmit = async () => {
    if (!reportReason) return
    if (!token) {
      showAlert('Please log in to report a post.', 'warning')
      return
    }

    setReportSubmitting(true)
    try {
      const params = new URLSearchParams({
        submission_id: String(submission.id),
        reason: reportReason,
      })
      if (reportDetails.trim()) {
        params.append('details', reportDetails.trim())
      }

      const response = await fetch(`${API_URL}/reports/?${params.toString()}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.detail || 'Unable to submit report')
      }

      showAlert({
        title: 'Report Submitted',
        message: 'Thank you. Your report has been submitted for review.',
        type: 'success',
      })
      setReportModalOpen(false)
      setReportReason('')
      setReportDetails('')
    } catch (err) {
      console.error('Error submitting report:', err)
      showAlert(err.message, 'error')
    } finally {
      setReportSubmitting(false)
    }
  }

  const isPostOwner =
    isOwner !== undefined
      ? isOwner
      : Boolean(currentUser) &&
        (currentUser.id === submission.user_id ||
          currentUser.user_id === submission.user_id ||
          currentUser.role === 'admin')

  const authorName = submission.student_name || submission.user_name || 'Academic Arc Author'
  const authorAvatar =
    submission.profile_picture ||
    submission.user?.profile_picture ||
    (currentUser && (currentUser.user_id === submission.user_id || currentUser.id === submission.user_id)
      ? currentUser.profile_picture
      : null)
  const authorInitial = authorName.charAt(0).toUpperCase() || 'A'

  const formattedDate = submission.created_at
    ? new Date(submission.created_at).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : ''

  const handleCloseModal = () => {
    setMobileActiveTab('content')
    setIsPresetOpen(false)
    setMenuOpen(false)
    onClose()
  }

  const renderMediaContent = () => {
    if (isUploadedVideo(submission.media_url)) {
      return (
        <video
          src={submission.media_url}
          controls
          autoPlay
          playsInline
          preload="metadata"
        />
      )
    }
    if (submission.media_url?.includes('facebook.com')) {
      return <FacebookEmbed url={submission.media_url} />
    }
    if (getEmbedUrl(submission.media_url)) {
      return (
        <iframe
          src={getEmbedUrl(submission.media_url)}
          title={submission.heading || 'Submission preview'}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      )
    }
    const isPdf =
      submission.media_type === 'application/pdf' ||
      submission.media_url?.toLowerCase().endsWith('.pdf')

    if (isPdf) {
      return (
        <div style={{ width: '100%', height: '100%', minHeight: '380px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#1c1b18' }}>
          <iframe
            src={submission.media_url}
            title={submission.heading || 'PDF Document'}
            style={{ width: '100%', height: '100%', minHeight: '360px', border: 'none', flex: 1 }}
          />
          <a
            href={submission.media_url}
            target="_blank"
            rel="noopener noreferrer"
            style={{ padding: '8px 18px', background: '#f07c22', color: '#ffffff', borderRadius: '8px', textDecoration: 'none', margin: '10px', fontSize: '13px', fontWeight: 600 }}
          >
            Open / Download PDF ↗
          </a>
        </div>
      )
    }

    const isDoc =
      submission.media_type?.includes('word') ||
      submission.media_url?.toLowerCase().endsWith('.docx') ||
      submission.media_url?.toLowerCase().endsWith('.doc')

    if (isDoc) {
      return (
        <div style={{ padding: '40px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' }}>
          <span style={{ fontSize: '48px' }}>📄</span>
          <strong style={{ fontSize: '16px' }}>{submission.heading || 'Document Attached'}</strong>
          <a
            href={submission.media_url}
            target="_blank"
            rel="noopener noreferrer"
            style={{ padding: '10px 20px', background: '#f07c22', color: '#ffffff', borderRadius: '8px', textDecoration: 'none', fontWeight: 600, fontSize: '14px' }}
          >
            Download / View Document ↗
          </a>
        </div>
      )
    }

    if (submission.media_url) {
      return <img src={submission.media_url} alt={submission.heading || 'Submission'} />
    }
    if (submission.written_content) {
      return <div className="viewer-writing">{submission.written_content}</div>
    }
    return <div className="viewer-no-media">No preview available</div>
  }

  const renderMenuDropdown = () => (
    <div className="submission-viewer-dropdown">
      <button
        type="button"
        className={`save-option ${isSaved ? 'is-saved' : ''}`}
        onClick={() => {
          setMenuOpen(false)
          handleToggleSave()
        }}
      >
        <BookmarkIcon filled={isSaved} size={15} />
        <span>{isSaved ? 'Remove from Saved' : 'Save'}</span>
      </button>
      {isPostOwner ? (
        <>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false)
              handleCloseModal()
              navigate(`/submit?edit=${submission.id}`)
            }}
          >
            ✏️ Edit post
          </button>
          <button
            type="button"
            className="share-option"
            onClick={() => {
              setMenuOpen(false)
              handleShare()
            }}
          >
            <img src="/Icons/share.svg" alt="Share" /> Share
          </button>
          <button
            type="button"
            className="delete-option"
            onClick={() => {
              setMenuOpen(false)
              handleDeletePost()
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
            setMenuOpen(false)
            if (!isLoggedIn) {
              showAlert('Please log in to report a post.', 'info')
              return
            }
            setReportModalOpen(true)
          }}
        >
          🚩 Report post
        </button>
      )}
    </div>
  )

  const renderCommentsSection = (isMobile = false) => (
    <div className={`viewer-comments-section ${isMobile ? 'mobile-comments-section' : ''}`}>
      <div className="viewer-comments-header">
        <h3>
          <span>💬 Comments</span>
          <span className="viewer-comments-count-badge">
            {comments.length}
          </span>
        </h3>
      </div>

      {/* COMMENTS LIST */}
      <div className={`viewer-comments-list ${isMobile ? 'mobile-comments-list' : ''}`}>
        {commentsLoading ? (
          <div className="viewer-comments-loading">Loading comments...</div>
        ) : comments.length === 0 ? (
          <div className="viewer-comments-empty">
            <p>No comments yet</p>
            <span>Select a preset comment below to share encouraging feedback!</span>
          </div>
        ) : (
          comments.map((comment) => {
            const badge = getCategoryBadge(comment.category)
            const isOwner =
              currentUser &&
              (currentUser.user_id === comment.user_id ||
                currentUser.id === comment.user_id ||
                currentUser.role === 'admin')
            return (
              <div key={comment.id} className="viewer-comment-item">
                <div className="comment-user-avatar">
                  {comment.profile_picture ? (
                    <img src={comment.profile_picture} alt={comment.user_name} />
                  ) : (
                    comment.user_name?.charAt(0).toUpperCase() || 'U'
                  )}
                </div>
                <div className="comment-body">
                  <div className="comment-meta">
                    <strong className="comment-author">{comment.user_name}</strong>
                    <span className={`comment-category-pill ${badge.className}`}>
                      {badge.icon} {badge.label}
                    </span>
                    <span className="comment-time">
                      {formatCommentTime(comment.created_at)}
                    </span>
                    {isOwner && (
                      <button
                        type="button"
                        className="comment-delete-btn"
                        onClick={() => handleDeleteComment(comment.id)}
                        title="Delete comment"
                      >
                        <img src="/Icons/f7_trash.svg" alt="Delete" />
                      </button>
                    )}
                  </div>
                  <div className="comment-text-bubble">
                    {comment.comment_text}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* ADD COMMENT PRESET PICKER */}
      <div className={`viewer-add-comment-wrapper ${isMobile ? 'mobile-add-comment-wrapper' : ''}`}>
        {!isLoggedIn ? (
          <div className="viewer-comment-signin-prompt">
            <span>Log in to share encouraging feedback!</span>
            <button
              type="button"
              className="signin-to-comment-btn"
              onClick={() => navigate('/login', { state: { from: location.pathname } })}
            >
              Sign In
            </button>
          </div>
        ) : !isPresetOpen ? (
          <button
            type="button"
            className="open-presets-trigger-btn"
            onClick={() => setIsPresetOpen(true)}
          >
            <span className="open-presets-icon">💬</span>
            <span className="open-presets-placeholder">Choose a preset comment to share...</span>
            <span className="open-presets-action-label">Add Comment</span>
          </button>
        ) : (
          <div className="preset-picker-panel">
            <div className="preset-picker-header">
              <span className="preset-picker-title">Select a preset comment:</span>
              <button
                type="button"
                className="preset-picker-close-btn"
                onClick={() => {
                  setIsPresetOpen(false)
                  setSelectedPreset('')
                }}
              >
                ✕
              </button>
            </div>

            {/* Category tabs */}
            <div className="preset-category-tabs">
              {PRESET_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`preset-tab tab-${cat.id} ${
                    activePresetCategory === cat.id ? 'active' : ''
                  }`}
                  onClick={() => {
                    setActivePresetCategory(cat.id)
                    setSelectedPreset('')
                  }}
                >
                  <span>{cat.icon}</span> {cat.label}
                </button>
              ))}
            </div>

            {/* Presets list */}
            <div className="preset-options-list">
              {COMMENT_PRESETS[activePresetCategory].map((presetText) => {
                const isSelected = selectedPreset === presetText
                return (
                  <button
                    key={presetText}
                    type="button"
                    className={`preset-option-chip ${isSelected ? 'selected' : ''}`}
                    onClick={() => setSelectedPreset(presetText)}
                  >
                    <span className="preset-check-icon">
                      {isSelected ? '✓' : '•'}
                    </span>
                    <span className="preset-chip-text">{presetText}</span>
                  </button>
                )
              })}
            </div>

            {/* Footer */}
            <div className="preset-picker-footer">
              <div className="preset-selected-preview">
                {selectedPreset ? (
                  <span className="preview-text">"{selectedPreset}"</span>
                ) : (
                  <span className="preview-prompt">Tap a preset above to choose it</span>
                )}
              </div>
              <button
                type="button"
                className="post-comment-btn"
                disabled={!selectedPreset || submittingComment}
                onClick={handlePostComment}
              >
                {submittingComment ? 'Posting...' : 'Post Comment'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div className="submission-viewer-overlay" onClick={handleCloseModal}>
      {!isMobile ? (
        /* DESKTOP MODAL LAYOUT */
        <div className="submission-viewer desktop-viewer" onClick={(e) => e.stopPropagation()}>
        {/* MEDIA SECTION (LEFT) */}
        <div
          ref={desktopMediaSlotRef}
          className={`submission-viewer-media ${!submission.media_url && submission.written_content ? 'is-writing' : ''}`}
        >
          {!hasBorrowedMedia && renderMediaContent()}
        </div>

        {/* DETAILS SECTION (RIGHT) */}
        <div className="submission-viewer-details">
          {/* AUTHOR HEADER & TOP CONTROLS */}
          <div className="submission-viewer-header">
            <div className="viewer-avatar">
              {authorAvatar ? (
                <img src={authorAvatar} alt={authorName} />
              ) : (
                authorInitial
              )}
            </div>

            <div className="viewer-author-meta">
              <strong>{authorName}</strong>
              <span>
                {submission.content_type || 'Creative Work'}
                {formattedDate && ` · ${formattedDate}`}
              </span>
            </div>

            {/* 3-DOTS MENU & CLOSE BUTTON */}
            <div className="submission-viewer-controls">
              <div className="submission-viewer-menu-wrapper" ref={menuRef}>
                <button
                  type="button"
                  className="submission-viewer-menu-btn"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-label="Post options"
                  aria-expanded={menuOpen}
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="currentColor"
                  >
                    <circle cx="5" cy="12" r="2" />
                    <circle cx="12" cy="12" r="2" />
                    <circle cx="19" cy="12" r="2" />
                  </svg>
                </button>

                {menuOpen && renderMenuDropdown()}
              </div>

              <button
                type="button"
                className="submission-viewer-close"
                onClick={handleCloseModal}
                aria-label="Close viewer"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="15"
                  height="15"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </div>

          <h2>{submission.heading}</h2>

          {submission.description && (
            <p className="viewer-description">{submission.description}</p>
          )}

          {/* ACTIONS BAR (LIKE & SHARE) */}
          <div className="viewer-actions-bar">
            <button
              type="button"
              className={`submission-like ${likeState.liked_by_user ? 'liked' : ''}`}
              onClick={handleLike}
              disabled={liking}
              aria-label="Like post"
            >
              <span className="like-icon-svg">
                <img
                  src={likeState.liked_by_user ? '/Icons/LIKE.svg' : '/Icons/DISLIKE.svg'}
                  alt={likeState.liked_by_user ? 'Liked' : 'Like'}
                />
              </span>
              <span>{likeState.like_count}</span>
            </button>

            <button
              type="button"
              className="submission-share"
              onClick={handleShare}
              aria-label="Share submission"
            >
              <img src="/Icons/share.svg" alt="Share" />
              <span>Share</span>
            </button>
          </div>

          {/* COMMENTS SECTION */}
          {renderCommentsSection(false)}
        </div>
      </div>

      ) : (
        /* RESPONSIVE MOBILE MODAL LAYOUT */
        <div
          className={`mobile-viewer ${
            mobileActiveTab === 'comments' ? 'is-comments-view' : 'is-content-view'
          } ${!submission.media_url && submission.written_content ? 'is-writing-post' : ''}`}
          onClick={(e) => e.stopPropagation()}
        >
        {/* MOBILE TOP HEADER */}
        <div className="mobile-viewer-header">
          <div className="mobile-viewer-header-left">
            {mobileActiveTab === 'comments' && (
              <button
                type="button"
                className="mobile-back-to-content-btn"
                onClick={() => setMobileActiveTab('content')}
                aria-label="Back to post content"
                title="Back to post"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>
            )}

            <div className="viewer-avatar">
              {authorAvatar ? (
                <img src={authorAvatar} alt={authorName} />
              ) : (
                authorInitial
              )}
            </div>

            <div className="viewer-author-meta">
              <strong>{authorName}</strong>
              <span>
                {submission.content_type || 'Creative Work'}
                {formattedDate && ` · ${formattedDate}`}
              </span>
            </div>
          </div>

          <div className="submission-viewer-controls">
            <div className="submission-viewer-menu-wrapper">
              <button
                type="button"
                className="submission-viewer-menu-btn"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="Post options"
                aria-expanded={menuOpen}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="currentColor"
                >
                  <circle cx="5" cy="12" r="2" />
                  <circle cx="12" cy="12" r="2" />
                  <circle cx="19" cy="12" r="2" />
                </svg>
              </button>

              {menuOpen && renderMenuDropdown()}
            </div>

            <button
              type="button"
              className="submission-viewer-close"
              onClick={handleCloseModal}
              aria-label="Close viewer"
            >
              <svg
                viewBox="0 0 24 24"
                width="15"
                height="15"
                stroke="currentColor"
                strokeWidth="2.5"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        {/* MOBILE BODY: TAB CONTENT */}
        {mobileActiveTab === 'content' ? (
          <>
            {/* MIDDLE: CONTENT */}
            <div
              ref={mobileMediaSlotRef}
              className={`mobile-viewer-content ${!submission.media_url && submission.written_content ? 'is-writing' : ''}`}
            >
              {!hasBorrowedMedia && renderMediaContent()}
            </div>

            {/* BOTTOM: TITLE & ACTIONS */}
            <div className="mobile-viewer-footer">
              <div className="mobile-viewer-title-row">
                <h2>{submission.heading}</h2>
                {submission.description && (
                  <p className="mobile-viewer-desc">{submission.description}</p>
                )}
              </div>

              <div className="mobile-viewer-actions">
                <button
                  type="button"
                  className={`mobile-action-btn mobile-like-btn ${likeState.liked_by_user ? 'liked' : ''}`}
                  onClick={handleLike}
                  disabled={liking}
                  aria-label="Like post"
                >
                  <span className="mobile-action-icon">
                    <img
                      src={likeState.liked_by_user ? '/Icons/LIKE.svg' : '/Icons/DISLIKE.svg'}
                      alt={likeState.liked_by_user ? 'Liked' : 'Like'}
                    />
                  </span>
                  <span>{likeState.like_count}</span>
                </button>

                <button
                  type="button"
                  className="mobile-action-btn mobile-comment-btn"
                  onClick={() => setMobileActiveTab('comments')}
                  aria-label="View comments"
                >
                  <span className="mobile-action-icon">
                    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                  </span>
                  <span>{comments.length}</span>
                </button>

                <button
                  type="button"
                  className="mobile-action-btn mobile-share-btn"
                  onClick={handleShare}
                  aria-label="Share post"
                >
                  <span className="mobile-action-icon">
                    <img src="/Icons/share.svg" alt="Share" />
                  </span>
                  <span>Share</span>
                </button>
              </div>
            </div>
          </>
        ) : (
          /* MOBILE COMMENTS VIEW */
          <div className="mobile-viewer-comments-pane">
            {renderCommentsSection(true)}
          </div>
        )}
      </div>
      )}

      {/* REPORT POST MODAL */}
      {reportModalOpen && (
        <div
          className="report-modal-overlay"
          onClick={() => {
            if (!reportSubmitting) {
              setReportModalOpen(false)
              setReportReason('')
              setReportDetails('')
            }
          }}
        >
          <div className="report-modal" onClick={(e) => e.stopPropagation()}>
            <div className="report-modal-header">
              <div>
                <h2>Report this post</h2>
                <p>Help us understand what's wrong with this submission.</p>
              </div>
              <button
                type="button"
                className="report-modal-close"
                onClick={() => {
                  if (!reportSubmitting) {
                    setReportModalOpen(false)
                    setReportReason('')
                    setReportDetails('')
                  }
                }}
                disabled={reportSubmitting}
                aria-label="Close report modal"
              >
                ×
              </button>
            </div>

            <div className="report-reasons">
              {REPORT_REASONS.map((reason) => (
                <label
                  key={reason}
                  className={`report-reason ${reportReason === reason ? 'selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="modal-report-reason"
                    value={reason}
                    checked={reportReason === reason}
                    onChange={(e) => setReportReason(e.target.value)}
                    disabled={reportSubmitting}
                  />
                  <span>{reason}</span>
                </label>
              ))}
            </div>

            <div className="report-details">
              <label htmlFor="modal-report-details-input">
                Additional details
                <span> (optional)</span>
              </label>
              <textarea
                id="modal-report-details-input"
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Tell us anything else that may help us review this report..."
                maxLength={1000}
                disabled={reportSubmitting}
              />
              <small>{reportDetails.length}/1000</small>
            </div>

            <div className="report-modal-actions">
              <button
                type="button"
                className="report-cancel-button"
                onClick={() => {
                  if (!reportSubmitting) {
                    setReportModalOpen(false)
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
                onClick={handleReportSubmit}
                disabled={!reportReason || reportSubmitting}
              >
                {reportSubmitting ? 'Submitting...' : 'Submit report'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default SubmissionModal
