"use client"
import { useEffect, useRef, useCallback } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

gsap.registerPlugin(ScrollTrigger)

const TOTAL_FRAMES = 240
const FRAME_PATH = (i: number) =>
  `/sequence/ezgif-frame-${String(i + 1).padStart(3, "0")}.jpg`

export function ScrollSequence() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const framesRef = useRef<HTMLImageElement[]>([])
  const currentFrameRef = useRef(0)
  const loadedCountRef = useRef(0)
  const successfullyLoadedRef = useRef<Set<number>>(new Set())

  const renderFrame = useCallback((index: number) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const cssW = window.innerWidth
    const cssH = window.innerHeight

    const frame = framesRef.current[index]
    if (!frame || !successfullyLoadedRef.current.has(index)) {
      // Try to find nearest loaded frame
      let nearest = -1
      for (let d = 1; d < TOTAL_FRAMES; d++) {
        if (successfullyLoadedRef.current.has(index - d)) { nearest = index - d; break }
        if (successfullyLoadedRef.current.has(index + d)) { nearest = index + d; break }
      }
      if (nearest >= 0) {
        drawImage(ctx, framesRef.current[nearest], cssW, cssH, dpr)
        return
      }
      // Total fallback: draw gradient
      ctx.save()
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const grad = ctx.createLinearGradient(0, 0, 0, cssH)
      grad.addColorStop(0, "#EFF6FF")
      grad.addColorStop(1, "#DBEAFE")
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, cssW, cssH)
      ctx.fillStyle = "#2563EB"
      ctx.font = "bold 20px Inter, system-ui, sans-serif"
      ctx.textAlign = "center"
      ctx.fillText("Loading…", cssW / 2, cssH / 2)
      ctx.restore()
      return
    }

    drawImage(ctx, frame, cssW, cssH, dpr)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const setCanvasSize = () => {
      const dpr = window.devicePixelRatio || 1
      canvas.width = window.innerWidth * dpr
      canvas.height = window.innerHeight * dpr
      canvas.style.width = `${window.innerWidth}px`
      canvas.style.height = `${window.innerHeight}px`
      renderFrame(currentFrameRef.current)
    }

    // Preload all frames
    const images: HTMLImageElement[] = []
    let loaded = 0
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const img = new Image()
      img.src = FRAME_PATH(i)
      img.onload = () => {
        loaded++
        successfullyLoadedRef.current.add(i)
        loadedCountRef.current = loaded
        // Render first frame immediately when it loads
        if (i === 0 || (currentFrameRef.current === i)) {
          renderFrame(currentFrameRef.current)
        }
        // When the first batch (frame 0) loads, render immediately
        if (loaded >= 10 && currentFrameRef.current === 0) {
          renderFrame(0)
        }
      }
      img.onerror = () => {
        loaded++
        loadedCountRef.current = loaded
      }
      images.push(img)
    }
    framesRef.current = images

    // GSAP ScrollTrigger
    const trigger = ScrollTrigger.create({
      trigger: containerRef.current,
      start: "top top",
      end: "bottom bottom",
      pin: canvas,
      scrub: 0.15,
      onUpdate: (self) => {
        const frameIndex = Math.min(
          TOTAL_FRAMES - 1,
          Math.max(0, Math.round(self.progress * (TOTAL_FRAMES - 1)))
        )
        if (frameIndex !== currentFrameRef.current) {
          currentFrameRef.current = frameIndex
          renderFrame(frameIndex)
        }
      },
    })

    setCanvasSize()
    window.addEventListener("resize", setCanvasSize)

    return () => {
      trigger.kill()
      window.removeEventListener("resize", setCanvasSize)
    }
  }, [renderFrame])

  return (
    <div ref={containerRef} style={{ height: "500vh", position: "relative" }}>
      <canvas
        ref={canvasRef}
        style={{
          position: "sticky",
          top: 0,
          left: 0,
          width: "100%",
          height: "100vh",
          display: "block",
          backgroundColor: "#f8fafc",
        }}
      />
      <SequenceTextOverlays />
    </div>
  )
}

function drawImage(
  ctx: CanvasRenderingContext2D,
  frame: HTMLImageElement,
  cssW: number,
  cssH: number,
  dpr: number
) {
  ctx.save()
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = "high"

  // Cover the canvas
  const imgRatio = frame.naturalWidth / frame.naturalHeight
  const canvasRatio = cssW / cssH
  let drawW: number, drawH: number, drawX: number, drawY: number
  if (imgRatio > canvasRatio) {
    drawH = cssH
    drawW = drawH * imgRatio
    drawX = (cssW - drawW) / 2
    drawY = 0
  } else {
    drawW = cssW
    drawH = drawW / imgRatio
    drawX = 0
    drawY = (cssH - drawH) / 2
  }

  ctx.clearRect(0, 0, cssW, cssH)
  ctx.drawImage(frame, drawX, drawY, drawW, drawH)
  ctx.restore()
}

// Text overlays pinned at scroll positions
function SequenceTextOverlays() {
  const overlays = [
    { top: "80vh",  headline: "Every unit tracked.", sub: "From yarn sourcing to shipment — live.", align: "left" as const },
    { top: "180vh", headline: "Your buyer sees it too.", sub: "No messages. No chasing. Just a live link.", align: "right" as const },
    { top: "280vh", headline: "Cutting, stitching, finishing — all at once.", sub: "Real concurrent tracking. Not a single status field.", align: "left" as const },
    { top: "390vh", headline: "Ship confidently.", sub: "Full audit trail. Zero WhatsApp chaos.", align: "center" as const },
  ]

  return (
    <div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, pointerEvents: "none" }}>
      {overlays.map((o, i) => (
        <div key={i} style={{ position: "absolute", top: o.top, width: "100%", display: "flex", alignItems: "center", height: "100vh" }}>
          <div className="max-w-7xl w-full mx-auto px-6 md:px-12">
            <ScrollText headline={o.headline} sub={o.sub} align={o.align} />
          </div>
        </div>
      ))}
    </div>
  )
}

function ScrollText({ headline, sub, align }: { headline: string; sub: string; align: "left" | "right" | "center" }) {
  const alignment = align === "right" ? "ml-auto" : align === "center" ? "mx-auto" : ""
  return (
    <div className={`max-w-md p-8 bg-white/85 backdrop-blur-xl border border-white/60 shadow-2xl rounded-2xl ${alignment}`}
         style={{ pointerEvents: "auto" }}>
      <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900 leading-tight tracking-tight">{headline}</h2>
      <p className="mt-3 text-base md:text-lg text-slate-600 leading-relaxed">{sub}</p>
    </div>
  )
}
