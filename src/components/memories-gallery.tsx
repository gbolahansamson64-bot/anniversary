"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Heart, Play, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { memories, type Memory } from "@/config/memories";
import { cloudinaryUrl, videoPosterUrl } from "@/lib/cloudinary";
import { useBackgroundMusic } from "./background-music";
import "./memories-gallery.css";

type Filter = "all" | "image" | "video";

function tileSrc(memory: Memory) {
  if (memory.thumbnail) return memory.thumbnail;
  return memory.type === "image"
    ? cloudinaryUrl(memory.src, "c_fill,g_auto,w_480,h_480,f_auto,q_auto")
    : videoPosterUrl(memory.src);
}

function bigSrc(memory: Memory) {
  return cloudinaryUrl(memory.src, "c_limit,w_1600,f_auto,q_auto");
}

function posterSrc(memory: Memory) {
  return memory.thumbnail || videoPosterUrl(memory.src, { w: 900 });
}

function Tile({ memory, label, onOpen }: { memory: Memory; label: string; onOpen: () => void }) {
  const [failed, setFailed] = useState(false);
  const src = tileSrc(memory);
  return (
    <motion.button type="button" className="mg-tile" onClick={onOpen} whileTap={{ scale: 0.96 }} aria-label={`Open ${memory.type === "video" ? "video" : "photo"}: ${label}`}>
      {src && !failed
        ? <img src={src} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setFailed(true)} />
        : <span className="mg-fallback" aria-hidden="true"><Heart size={26} fill="currentColor" /></span>}
      <span className="mg-cover" aria-hidden="true"><Heart size={26} fill="currentColor" /></span>
      {memory.type === "video" && <span className="mg-play" aria-hidden="true"><Play size={13} fill="currentColor" /></span>}
      {(memory.caption || memory.date) && (
        <span className="mg-label">
          {memory.caption && <strong>{memory.caption}</strong>}
          {memory.date && <small>{memory.date}</small>}
        </span>
      )}
    </motion.button>
  );
}

/** The big picture or video. Shows a soft pulsing heart until the file has actually arrived. */
function Stage({ memory }: { memory: Memory }) {
  const [ready, setReady] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  // A picture that is already cached can finish loading before React attaches onLoad.
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) setReady(true);
  }, []);

  const showLoader = !failed && (!ready || buffering);
  const hasText = Boolean(memory.caption || memory.date);

  return <>
    {showLoader && <div className="mg-loader" role="status" aria-label="Loading"><Heart size={44} fill="currentColor" /></div>}
    {failed && <p className="mg-error" role="alert"><Heart size={26} fill="currentColor" />This one couldn’t load. Please check your connection and try again 💗</p>}
    <div className="mg-stage" onClick={(event) => event.stopPropagation()}>
      {!failed && (memory.type === "image"
        ? <img ref={imgRef} className={`mg-media${ready ? "" : " is-loading"}`} src={bigSrc(memory)} alt={memory.caption ?? ""} onLoad={() => setReady(true)} onError={() => setFailed(true)} />
        : <video className={`mg-media${ready ? "" : " is-loading"}`} src={memory.src} poster={posterSrc(memory) || undefined} controls autoPlay playsInline preload="metadata"
            onLoadedMetadata={() => setReady(true)} onLoadedData={() => setReady(true)} onCanPlay={() => setBuffering(false)} onPlaying={() => setBuffering(false)} onWaiting={() => setBuffering(true)} onError={() => setFailed(true)} />)}
      {hasText && ready && (
        <p className="mg-caption">
          {memory.caption && <strong>{memory.caption}</strong>}
          {memory.date && <small>{memory.date}</small>}
        </p>
      )}
    </div>
  </>;
}

function Lightbox({ items, index, onClose, onMove }: { items: Memory[]; index: number; onClose: () => void; onMove: (next: number) => void }) {
  const music = useBackgroundMusic();
  const touchX = useRef<number | null>(null);
  const current = items[index];
  const hasPrev = index > 0;
  const hasNext = index < items.length - 1;

  const prev = useCallback(() => { if (hasPrev) onMove(index - 1); }, [hasPrev, index, onMove]);
  const next = useCallback(() => { if (hasNext) onMove(index + 1); }, [hasNext, index, onMove]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft") prev();
      if (event.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, prev, next]);

  // Pause the background music while a video with its own sound is open.
  const isVideo = current?.type === "video";
  useEffect(() => {
    if (!isVideo) return;
    music.suspend();
    return () => music.resume();
  }, [isVideo, music]);

  if (!current) return null;

  return createPortal(
    <motion.div
      className="mg-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Memory viewer"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      onTouchStart={(event) => { touchX.current = event.touches[0]?.clientX ?? null; }}
      onTouchEnd={(event) => {
        const start = touchX.current;
        touchX.current = null;
        const end = event.changedTouches[0]?.clientX;
        if (start === null || end === undefined || isVideo) return;
        if (end - start > 60) prev();
        else if (start - end > 60) next();
      }}
    >
      <button type="button" className="mg-close" aria-label="Close" onClick={(event) => { event.stopPropagation(); onClose(); }}><X size={18} /></button>
      <span className="mg-count">{index + 1} / {items.length}</span>

      <Stage key={current.id} memory={current} />

      {hasPrev && <button type="button" className="mg-nav mg-prev" aria-label="Previous" onClick={(event) => { event.stopPropagation(); prev(); }}><ArrowLeft size={20} /></button>}
      {hasNext && <button type="button" className="mg-nav mg-next" aria-label="Next" onClick={(event) => { event.stopPropagation(); next(); }}><ArrowRight size={20} /></button>}
    </motion.div>,
    document.body,
  );
}

export default function MemoriesGallery() {
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<number | null>(null);

  const photoCount = memories.filter((item) => item.type === "image").length;
  const videoCount = memories.length - photoCount;
  const visible = useMemo(() => memories.filter((item) => filter === "all" || item.type === filter), [filter]);
  const openIndex = openId === null ? -1 : visible.findIndex((item) => item.id === openId);
  const move = useCallback((next: number) => { const target = visible[next]; if (target) setOpenId(target.id); }, [visible]);
  const close = useCallback(() => setOpenId(null), []);

  if (memories.length === 0) {
    return <p className="mg-empty">Our memories are on their way 💗</p>;
  }

  const filters: { value: Filter; label: string; count: number }[] = [
    { value: "all", label: "All", count: memories.length },
    { value: "image", label: "Photos", count: photoCount },
    { value: "video", label: "Videos", count: videoCount },
  ];

  return <>
    <div className="mg-filters" role="tablist" aria-label="Filter memories">
      {filters.filter((item) => item.count > 0).map((item) => (
        <button key={item.value} type="button" role="tab" aria-selected={filter === item.value} className="mg-filter" onClick={() => setFilter(item.value)}>
          {item.label} <span>{item.count}</span>
        </button>
      ))}
    </div>
    <p className="mg-hint">Tap any picture or video to see it clearly 💗</p>
    <div className="mg-grid">
      {visible.map((memory, index) => (
        <Tile key={memory.id} memory={memory} label={memory.caption || `Memory ${String(index + 1).padStart(2, "0")}`} onOpen={() => setOpenId(memory.id)} />
      ))}
    </div>
    <AnimatePresence>
      {openIndex >= 0 && <Lightbox key="viewer" items={visible} index={openIndex} onClose={close} onMove={move} />}
    </AnimatePresence>
  </>;
}