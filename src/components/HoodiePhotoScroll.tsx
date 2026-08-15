"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { useScroll, useTransform, motion, AnimatePresence } from "framer-motion";

export interface StageData {
  id: string;
  step: string;
  name: string;
  metric: string;
  spec: string;
  detail: string;
  pantone?: string;
  caliper?: string;
}

export const STAGES: StageData[] = [
  { id: "01", step: "PHASE 01", name: "YARN SOURCING", metric: "450 GSM", spec: "100% Organic Combed Ring-Spun Cotton", detail: "Raw fiber tensile testing & yarn count audit", pantone: "RAW COTTON #F5F5F0" },
  { id: "02", step: "PHASE 02", name: "PRECISION CUTTING", metric: "±0.5mm", spec: "Automated CNC Laser & Die Cutter", detail: "Multi-ply nest optimization (94.2% fabric yield)", caliper: "TOLERANCE 0.05mm" },
  { id: "03", step: "PHASE 03", name: "SCREEN PRINTING", metric: "PANTONE 19-3911", spec: "Water-based High-Density Emulsion", detail: "6-color rotary screen application with cure audit", pantone: "CHARCOAL 19-3911" },
  { id: "04", step: "PHASE 04", name: "STRUCTURAL STITCHING", metric: "12 SPI", spec: "5-Thread Flatlock Seaming", detail: "Double-needle hood assembly & bar-tack reinforcement", caliper: "PITCH 2.1mm" },
  { id: "05", step: "PHASE 05", name: "GARMENT WASHING", metric: "38°C ENZYME", spec: "Pre-shrunk Silicone Micro-Softener", detail: "Zero-shrinkage lock & vintage tactile finish", pantone: "FINISH LOCK OK" },
  { id: "06", step: "PHASE 06", name: "TRIM & FINISHING", metric: "300g RIB", spec: "Custom Aglet & Woven Brand Label", detail: "Drawcord insertion and rib-cuff seam anchoring", caliper: "RIB TENSION 45N" },
  { id: "07", step: "PHASE 07", name: "OPTICAL & LAB QC", metric: "100% AUDIT", spec: "AQL 1.0 Strict Inspection Standard", detail: "Color fastness, pull test & dimensional check", caliper: "PASS STAMP #04" },
  { id: "08", step: "PHASE 08", name: "PACKING & BARCODE", metric: "100% RECYCLED", spec: "Bio-Polymer Bags & EPC Gen2 RFID", detail: "Carton weight verification & serialized SKU tags", pantone: "RFID-SER-8942" },
  { id: "09", step: "PHASE 09", name: "CUSTOMS & DISPATCH", metric: "LIVE DDP", spec: "Air Freight Manifest #AF-8942", detail: "B/L release and buyer tracking link activated", caliper: "MANIFEST VERIFIED" },
];

const TOTAL_FRAMES = 240;
const FRAME_PATH = (i: number) =>
  `/sequence/ezgif-frame-${String(i + 1).padStart(3, "0")}.webp`;
const FRAME_FALLBACK = (i: number) =>
  `/sequence/ezgif-frame-${String(i + 1).padStart(3, "0")}.jpg`;

export function HoodiePhotoScroll() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imagesRef = useRef<HTMLImageElement[]>([]);
  const loadedSetRef = useRef<Set<number>>(new Set());
  const dimensionsRef = useRef({ cssW: 0, cssH: 0, dpr: 1 });
  const currentFrameRef = useRef<number>(0);

  const [currentStageIndex, setCurrentStageIndex] = useState(0);
  const [progressPct, setProgressPct] = useState(0);
  const [coords, setCoords] = useState({ x: 412.08, y: 891.44 });

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  const rawFrameIndex = useTransform(scrollYProgress, [0, 1], [0, TOTAL_FRAMES - 1]);

  const renderFrame = useCallback((index: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { cssW, cssH, dpr } = dimensionsRef.current;
    if (cssW === 0 || cssH === 0) return;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    let frameToDraw: HTMLImageElement | null = null;

    if (imagesRef.current[index] && loadedSetRef.current.has(index)) {
      frameToDraw = imagesRef.current[index];
    } else {
      // Find nearest loaded frame for instant zero-stutter playback
      let nearest = -1;
      for (let d = 1; d < TOTAL_FRAMES; d++) {
        if (index - d >= 0 && loadedSetRef.current.has(index - d)) { nearest = index - d; break; }
        if (index + d < TOTAL_FRAMES && loadedSetRef.current.has(index + d)) { nearest = index + d; break; }
      }
      if (nearest >= 0) {
        frameToDraw = imagesRef.current[nearest];
      }
    }

    if (frameToDraw && frameToDraw.naturalWidth > 0) {
      ctx.clearRect(0, 0, cssW, cssH);
      const imgW = frameToDraw.naturalWidth;
      const imgH = frameToDraw.naturalHeight;
      const hRatio = cssW / imgW;
      const vRatio = cssH / imgH;
      const ratio = Math.max(hRatio, vRatio);
      
      const drawW = Math.round(imgW * ratio);
      const drawH = Math.round(imgH * ratio);
      const drawX = Math.round((cssW - drawW) / 2);
      const drawY = Math.round((cssH - drawH) / 2);

      ctx.drawImage(frameToDraw, drawX, drawY, drawW, drawH);
    } else {
      ctx.clearRect(0, 0, cssW, cssH);
      const grad = ctx.createLinearGradient(0, 0, 0, cssH);
      grad.addColorStop(0, "#09090B");
      grad.addColorStop(1, "#18181B");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cssW, cssH);

      ctx.fillStyle = "#10B981";
      ctx.font = "600 13px Geist Mono, monospace";
      ctx.textAlign = "center";
      ctx.fillText("PRELOADING FRAME SEQUENCE TELEMETRY...", cssW / 2, cssH / 2);
    }

    ctx.restore();
  }, []);

  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(1, Math.floor(rect.width || window.innerWidth));
    const cssH = Math.max(1, Math.floor(rect.height || window.innerHeight));
    const dpr = Math.max(1, window.devicePixelRatio || 1);

    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    dimensionsRef.current = { cssW, cssH, dpr };

    renderFrame(currentFrameRef.current);
  }, [renderFrame]);

  // 2-Phase Progressive Preloader:
  // Phase 1: High-priority keyframes (every 3rd frame) for instant interaction
  // Phase 2: Asynchronously load remaining intermediate frames
  useEffect(() => {
    const images: HTMLImageElement[] = new Array(TOTAL_FRAMES);

    const loadSingleFrame = (i: number) => {
      if (images[i]) return;
      const img = new Image();
      img.src = FRAME_PATH(i);
      img.onload = () => {
        loadedSetRef.current.add(i);
        if (i === 0 || currentFrameRef.current === i) {
          renderFrame(i);
        }
      };
      img.onerror = () => {
        // Fallback to JPG if webp fails
        img.src = FRAME_FALLBACK(i);
      };
      images[i] = img;
    };

    // Phase 1: Keyframes (0, 3, 6, 9... ~80 frames)
    const KEYFRAME_STEP = 3;
    for (let i = 0; i < TOTAL_FRAMES; i += KEYFRAME_STEP) {
      loadSingleFrame(i);
    }
    imagesRef.current = images;
    resizeCanvas();

    // Phase 2: Load remaining frames in background after keyframes start
    const timer = setTimeout(() => {
      for (let i = 0; i < TOTAL_FRAMES; i++) {
        loadSingleFrame(i);
      }
    }, 150);

    const canvas = canvasRef.current;
    let resizeObserver: ResizeObserver | null = null;
    if (canvas && canvas.parentElement) {
      resizeObserver = new ResizeObserver(() => {
        resizeCanvas();
      });
      resizeObserver.observe(canvas.parentElement);
    }

    window.addEventListener("resize", resizeCanvas);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", resizeCanvas);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [renderFrame, resizeCanvas]);

  // Subscribe to scroll transform
  useEffect(() => {
    let animFrameId: number | null = null;

    const unsubscribe = rawFrameIndex.on("change", (latest) => {
      const frameIdx = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.floor(latest)));
      currentFrameRef.current = frameIdx;
      const pct = Math.round((frameIdx / (TOTAL_FRAMES - 1)) * 100);
      const stageIdx = Math.min(STAGES.length - 1, Math.floor((frameIdx / TOTAL_FRAMES) * STAGES.length));

      setProgressPct(pct);
      setCurrentStageIndex(stageIdx);
      setCoords({
        x: Number((400 + Math.sin(frameIdx * 0.05) * 45).toFixed(2)),
        y: Number((850 + Math.cos(frameIdx * 0.05) * 60).toFixed(2)),
      });

      if (animFrameId !== null) cancelAnimationFrame(animFrameId);
      animFrameId = requestAnimationFrame(() => {
        renderFrame(frameIdx);
      });
    });

    return () => {
      unsubscribe();
      if (animFrameId !== null) cancelAnimationFrame(animFrameId);
    };
  }, [rawFrameIndex, renderFrame]);

  const activeStage = STAGES[currentStageIndex] || STAGES[0];

  return (
    <section ref={containerRef} className="relative h-[585vh] bg-[#09090B] text-zinc-100 selection:bg-emerald-500 selection:text-black">
      {/* Viewport SVG Film Grain Overlay */}
      <div
        className="fixed inset-0 pointer-events-none z-40 opacity-[0.025] mix-blend-overlay"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
        }}
      />

      {/* Sticky Viewport Container */}
      <div className="sticky top-0 h-screen w-full flex flex-col justify-between p-5 md:p-10 overflow-hidden">
        
        {/* TOP HUD: Technical Specs Header */}
        <div className="relative z-20 flex justify-between items-start border-b border-zinc-800/80 pb-4 backdrop-blur-md">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className="font-mono text-[11px] uppercase tracking-widest text-emerald-400 font-semibold">
                LIVE PRODUCTION CADENCE // PO#3262
              </span>
            </div>
            <h2 className="text-xl md:text-3xl font-light tracking-tight text-zinc-100">
              Heavyweight French Terry Hoodie
            </h2>
          </div>

          <div className="text-right font-mono text-[11px] text-zinc-400 space-y-1">
            <div>AUDIT LATENCY: <span className="text-emerald-400 font-semibold">12ms</span></div>
            <div>DISPATCH PORT: <span className="text-zinc-200">PORT OF LA</span></div>
            <div>SPEC: <span className="text-zinc-300 font-medium">{activeStage.spec}</span></div>
          </div>
        </div>

        {/* CENTER: Canvas Image Sequence + Blueprint HUD Overlays */}
        <div className="absolute inset-0 z-10 flex items-center justify-center p-4 md:p-16">
          <div className="relative w-full h-full max-w-6xl max-h-[72vh] rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-950/70 shadow-2xl">
            
            {/* HTML5 Canvas Scrubber */}
            <canvas ref={canvasRef} className="w-full h-full object-cover block" />

            {/* Spec-Sheet Telemetry Reticle Overlay */}
            <div className="absolute inset-0 pointer-events-none p-5 md:p-8 flex flex-col justify-between">
              {/* Top registration marks */}
              <div className="flex justify-between items-center text-[10px] font-mono text-zinc-400/90 tracking-wider">
                <span className="bg-zinc-950/60 px-2 py-1 rounded border border-zinc-800/60">+ [X: {coords.x} Y: {coords.y}]</span>
                <span className="hidden sm:inline bg-zinc-950/60 px-2.5 py-1 rounded border border-zinc-800/60 text-zinc-400">REGISTRATION MARK // ISO-9001:2026 AUDITED</span>
                <span className="bg-zinc-950/60 px-2 py-1 rounded border border-zinc-800/60">+ [FRAME: {String(Math.floor((progressPct / 100) * 239 + 1)).padStart(3, "0")}/240]</span>
              </div>

              {/* Center Crosshairs */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 pointer-events-none border border-emerald-500/20 rounded-full flex items-center justify-center">
                <div className="w-full h-[1px] bg-emerald-500/20" />
                <div className="h-full w-[1px] bg-emerald-500/20 absolute" />
                <div className="w-3 h-3 border border-emerald-400/60 rounded-full absolute" />
              </div>

              {/* Bottom telemetry indicators */}
              <div className="flex justify-between items-end text-[10px] font-mono text-zinc-400">
                <div className="space-y-1 bg-zinc-950/70 p-2 rounded border border-zinc-800/60 backdrop-blur-sm">
                  <div>CAM: SENSOR-01 [<span className="text-emerald-400 font-semibold">ACTIVE</span>]</div>
                  {activeStage.pantone && <div className="text-zinc-300">COLOR: <span className="text-emerald-300 font-medium">{activeStage.pantone}</span></div>}
                </div>

                <div className="px-3 py-1.5 bg-zinc-950/90 backdrop-blur-md border border-emerald-500/40 text-emerald-400 rounded-lg shadow-lg font-bold text-xs flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  {progressPct}% COMPLETED
                </div>

                <div className="space-y-1 bg-zinc-950/70 p-2 rounded border border-zinc-800/60 text-right backdrop-blur-sm">
                  <div>+ [OPTICAL MATRIX OK]</div>
                  {activeStage.caliper && <div className="text-zinc-300">CALIPER: <span className="text-emerald-300 font-medium">{activeStage.caliper}</span></div>}
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* BOTTOM HUD: Stage Metric & Narrative Card */}
        <div className="relative z-20 grid grid-cols-1 md:grid-cols-12 gap-6 items-end border-t border-zinc-800/80 pt-4 backdrop-blur-md">
          
          {/* Active Stage Details */}
          <div className="md:col-span-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeStage.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className="space-y-1"
              >
                <div className="flex items-center gap-3 font-mono text-xs text-emerald-400">
                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 font-bold">{activeStage.step}</span>
                  <span>—</span>
                  <span className="text-zinc-300 font-medium">{activeStage.spec}</span>
                </div>
                <h3 className="text-2xl md:text-4xl font-normal tracking-tight text-white">
                  {activeStage.name}
                </h3>
                <p className="text-xs md:text-sm text-zinc-400 max-w-xl leading-relaxed">
                  {activeStage.detail}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Key Metric Tile */}
          <div className="md:col-span-4 flex flex-col items-end justify-end">
            <div className="p-3.5 bg-zinc-900/90 border border-zinc-800 rounded-xl text-right w-full md:w-auto min-w-[220px] shadow-lg backdrop-blur-md">
              <span className="text-[10px] font-mono text-zinc-500 uppercase block tracking-wider">Tolerance / Stage Spec</span>
              <span className="font-mono text-xl md:text-2xl font-semibold text-emerald-400">{activeStage.metric}</span>
            </div>
          </div>

        </div>

      </div>
    </section>
  );
}
