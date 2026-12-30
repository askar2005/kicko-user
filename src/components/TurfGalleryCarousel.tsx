import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Image as ImageIcon, Maximize2, X } from 'lucide-react';

interface TurfGalleryCarouselProps {
  images: string[];
  alt: string;
}

const AUTO_SLIDE_MS = 4000;

const TurfGalleryCarousel: React.FC<TurfGalleryCarouselProps> = ({ images, alt }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());
  const [isPaused, setIsPaused] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  const validImages = images.filter((url) => Boolean(url) && !failedUrls.has(url));
  const total = validImages.length;

  useEffect(() => {
    if (activeIndex >= total && total > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, total]);

  useEffect(() => {
    setFailedUrls(new Set());
    setActiveIndex(0);
  }, [images.join('|')]);

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    setActiveIndex((prev) => (prev > 0 ? prev - 1 : total - 1));
  }, [total]);

  const goNext = useCallback(() => {
    if (total <= 1) return;
    setActiveIndex((prev) => (prev < total - 1 ? prev + 1 : 0));
  }, [total]);

  // Auto-slide every 4s when multiple images exist and not paused/fullscreen
  useEffect(() => {
    if (total <= 1 || isPaused || isFullscreen) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev < total - 1 ? prev + 1 : 0));
    }, AUTO_SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [total, isPaused, isFullscreen]);

  // Keyboard navigation in fullscreen
  useEffect(() => {
    if (!isFullscreen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isFullscreen, goPrev, goNext]);

  const handleImageError = (url: string) => {
    setFailedUrls((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
    setIsPaused(true);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const startX = touchStartXRef.current;
    const endX = e.changedTouches[0]?.clientX ?? null;
    touchStartXRef.current = null;
    setIsPaused(false);
    if (startX === null || endX === null) return;
    const diff = startX - endX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) goNext();
      else goPrev();
    }
  };

  if (total === 0) {
    return (
      <div className="relative h-[400px] md:h-[500px] rounded-[16px] overflow-hidden shadow-[0_10px_25px_rgba(0,0,0,0.08)] bg-gradient-to-br from-emerald-50 via-gray-50 to-emerald-100/60 border border-gray-100 flex flex-col items-center justify-center text-center px-6">
        <div className="w-16 h-16 rounded-2xl bg-white shadow-sm border border-emerald-100 flex items-center justify-center mb-3">
          <ImageIcon size={28} className="text-emerald-600" />
        </div>
        <p className="text-base font-black text-text-heading">{alt}</p>
        <p className="text-xs font-semibold text-text-secondary mt-1">
          Turf gallery photos coming soon
        </p>
      </div>
    );
  }

  const currentUrl = validImages[Math.min(activeIndex, total - 1)];

  return (
    <div className="space-y-3">
      {/* Main Carousel Container */}
      <div
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') goPrev();
          else if (e.key === 'ArrowRight') goNext();
        }}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocus={() => setIsPaused(true)}
        onBlur={() => setIsPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative h-[400px] md:h-[500px] rounded-[16px] overflow-hidden group shadow-[0_10px_25px_rgba(0,0,0,0.08)] bg-gray-100 outline-none focus:ring-2 focus:ring-primary/40"
      >
        <div className="relative w-full h-full">
          {validImages.map((url, idx) => (
            <img
              key={url}
              src={url}
              alt={`${alt} ${idx + 1}`}
              loading={idx === activeIndex ? 'eager' : 'lazy'}
              onError={() => handleImageError(url)}
              onClick={() => setIsFullscreen(true)}
              className={`absolute inset-0 w-full h-full object-cover object-center cursor-zoom-in transition-opacity duration-500 ${
                idx === activeIndex ? 'opacity-100 z-[1]' : 'opacity-0 pointer-events-none z-0'
              }`}
            />
          ))}
        </div>

        {/* Fullscreen Hint Button */}
        <button
          type="button"
          aria-label="View image fullscreen"
          onClick={() => setIsFullscreen(true)}
          className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-black/50 hover:bg-black/70 text-white flex items-center justify-center backdrop-blur-sm transition-all opacity-90 md:opacity-0 md:group-hover:opacity-100"
        >
          <Maximize2 size={16} />
        </button>

        {/* Image Counter Badge */}
        {total > 1 && (
          <div className="absolute top-4 left-4 z-10 px-3 py-1.5 rounded-full bg-black/55 text-white text-xs font-bold backdrop-blur-sm">
            {activeIndex + 1} / {total}
          </div>
        )}

        {/* Prev / Next Controls */}
        {total > 1 && (
          <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 z-10 flex justify-between pointer-events-none opacity-90 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              aria-label="Previous image"
              onClick={(e) => {
                e.stopPropagation();
                goPrev();
              }}
              className="pointer-events-auto w-11 h-11 rounded-full bg-black/45 hover:bg-black/70 text-white backdrop-blur-md flex items-center justify-center transition-all"
            >
              <ChevronLeft size={22} />
            </button>
            <button
              type="button"
              aria-label="Next image"
              onClick={(e) => {
                e.stopPropagation();
                goNext();
              }}
              className="pointer-events-auto w-11 h-11 rounded-full bg-black/45 hover:bg-black/70 text-white backdrop-blur-md flex items-center justify-center transition-all"
            >
              <ChevronRight size={22} />
            </button>
          </div>
        )}

        {/* Pagination Dots */}
        {total > 1 && (
          <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 flex space-x-2">
            {validImages.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Go to image ${idx + 1}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex(idx);
                }}
                className={`h-2 rounded-full transition-all ${
                  idx === activeIndex ? 'w-8 bg-primary shadow' : 'w-2 bg-white/60 hover:bg-white'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Thumbnail Navigation */}
      {total > 1 && (
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {validImages.map((url, idx) => (
            <button
              key={`thumb-${url}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`relative shrink-0 w-20 h-14 rounded-xl overflow-hidden border-2 transition-all ${
                idx === activeIndex
                  ? 'border-primary ring-2 ring-primary/20'
                  : 'border-transparent opacity-70 hover:opacity-100'
              }`}
            >
              <img
                src={url}
                alt={`${alt} thumbnail ${idx + 1}`}
                loading="lazy"
                onError={() => handleImageError(url)}
                className="w-full h-full object-cover object-center"
              />
            </button>
          ))}
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      {isFullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setIsFullscreen(false)}
          className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label="Close fullscreen preview"
            onClick={() => setIsFullscreen(false)}
            className="absolute top-5 right-5 z-10 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all"
          >
            <X size={22} />
          </button>

          {total > 1 && (
            <div className="absolute top-6 left-6 px-3.5 py-1.5 rounded-full bg-white/10 text-white text-sm font-bold">
              {activeIndex + 1} / {total}
            </div>
          )}

          {total > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
                className="absolute left-4 md:left-8 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center transition-all"
              >
                <ChevronLeft size={26} />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                className="absolute right-4 md:right-8 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center transition-all"
              >
                <ChevronRight size={26} />
              </button>
            </>
          )}

          <img
            src={currentUrl}
            alt={`${alt} ${activeIndex + 1}`}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] object-contain rounded-lg select-none"
          />
        </div>
      )}
    </div>
  );
};

export default TurfGalleryCarousel;
