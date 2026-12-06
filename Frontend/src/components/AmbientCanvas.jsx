import { useEffect, useRef } from 'react'

/**
 * Subtle animated particle & constellation background using the Academic Arc
 * warm amber (#f07c22), ochre (#c87518), and cream (#f5f2ed) palette.
 */
function AmbientCanvas() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const prefersReducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches
    if (prefersReducedMotion) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animationId = null
    let width = 0
    let height = 0
    const mouse = { x: -9999, y: -9999, active: false }

    const COLORS = [
      'rgba(240, 124, 34, 0.55)',
      'rgba(255, 139, 53, 0.42)',
      'rgba(200, 117, 24, 0.45)',
      'rgba(245, 242, 237, 0.25)',
    ]

    const particleCount = window.innerWidth < 768 ? 32 : 72
    const particles = []

    const measure = () => {
      const parent = canvas.parentElement
      const rect = parent?.getBoundingClientRect()
      const nextWidth = Math.max(rect?.width || 0, window.innerWidth)
      const nextHeight = Math.max(rect?.height || 0, parent?.clientHeight || 0)
      return { nextWidth, nextHeight }
    }

    const resize = () => {
      const prevWidth = width
      const { nextWidth, nextHeight } = measure()
      width = nextWidth
      height = nextHeight

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = width * dpr
      canvas.height = height * dpr
      canvas.style.width = '100%'
      canvas.style.height = '100%'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      if (prevWidth > 0 && Math.abs(width - prevWidth) > 40) {
        for (const p of particles) {
          p.x = Math.random() * width
        }
      }
    }

    resize()

    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.34,
        vy: -0.14 - Math.random() * 0.28,
        radius: 1.1 + Math.random() * 2.1,
        color: COLORS[i % COLORS.length],
        phase: Math.random() * Math.PI * 2,
      })
    }

    const handleMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect()
      mouse.x = e.clientX - rect.left
      mouse.y = e.clientY - rect.top
      mouse.active = true
    }

    const handleMouseLeave = () => {
      mouse.active = false
    }

    let resizeObserver = null
    if ('ResizeObserver' in window && canvas.parentElement) {
      resizeObserver = new ResizeObserver(resize)
      resizeObserver.observe(canvas.parentElement)
    }

    window.addEventListener('resize', resize)
    window.addEventListener('mousemove', handleMouseMove, { passive: true })
    window.addEventListener('mouseleave', handleMouseLeave)

    const render = () => {
      ctx.clearRect(0, 0, width, height)

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]
        p.phase += 0.015
        p.x += p.vx + Math.sin(p.phase) * 0.12
        p.y += p.vy

        if (mouse.active) {
          const dx = p.x - mouse.x
          const dy = p.y - mouse.y
          const dist = Math.hypot(dx, dy)
          if (dist < 130 && dist > 0) {
            const force = ((130 - dist) / 130) * 0.65
            p.x += (dx / dist) * force
            p.y += (dy / dist) * force
          }
        }

        if (p.y < -12) {
          p.y = height + 12
          p.x = Math.random() * width
        }
        if (p.x < -12) p.x = width + 12
        if (p.x > width + 12) p.x = -12

        ctx.beginPath()
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2)
        ctx.fillStyle = p.color
        ctx.fill()

        // Connect nearby embers softly
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j]
          const dist = Math.hypot(p.x - q.x, p.y - q.y)
          if (dist < 115) {
            const alpha = (1 - dist / 115) * 0.14
            ctx.beginPath()
            ctx.moveTo(p.x, p.y)
            ctx.lineTo(q.x, q.y)
            ctx.strokeStyle = `rgba(240, 124, 34, ${alpha.toFixed(3)})`
            ctx.lineWidth = 0.7
            ctx.stroke()
          }
        }
      }

      animationId = requestAnimationFrame(render)
    }

    animationId = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(animationId)
      resizeObserver?.disconnect()
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseleave', handleMouseLeave)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="ambient-bg-canvas"
      aria-hidden="true"
    />
  )
}

export default AmbientCanvas
