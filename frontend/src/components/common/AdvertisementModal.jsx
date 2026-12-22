import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { X, Sparkles, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { contentService } from '../../services/contentService';
import { getAssetUrl } from '../../services/api';

const SLIDE_INTERVAL_MS = 3000;

export const AdvertisementModal = () => {
  const [ad, setAd] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    let isMounted = true;
    let showTimer = null;

    const fetchAd = async () => {
      try {
        const res = await contentService.getActiveAdvertisement();
        if (isMounted && res.success && res.data && res.data.isActive) {
          setAd(res.data);
          setActiveSlide(0);
          showTimer = setTimeout(() => {
            if (isMounted) setIsOpen(true);
          }, 1000);
        }
      } catch (err) {
        console.warn('[Ad Popup Load Notice]', err?.message || err);
      }
    };

    fetchAd();
    return () => {
      isMounted = false;
      if (showTimer) clearTimeout(showTimer);
    };
  }, []);

  const slides = useMemo(() => {
    if (!ad) return [];
    const list = [];
    if (Array.isArray(ad.images)) {
      ad.images.forEach((url) => {
        const trimmed = String(url || '').trim();
        if (trimmed && !list.includes(trimmed)) list.push(trimmed);
      });
    }
    if (ad.imageUrl && !list.includes(ad.imageUrl)) {
      list.unshift(ad.imageUrl);
    }
    return list;
  }, [ad]);

  // Automatic 3-second image slider looping back to the first image
  useEffect(() => {
    if (!isOpen || slides.length <= 1) return;
    const interval = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isOpen, slides.length]);

  const handleClose = () => {
    setIsOpen(false);
  };

  if (!isOpen || !ad) return null;

  const currentUrl = slides[activeSlide] || ad.imageUrl || '/banners/img2.png';

  const modalNode = (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-fadeIn overflow-y-auto"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white border border-slate-200/80 rounded-3xl shadow-2xl text-slate-900 my-auto"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-3 right-3 z-20 flex items-center justify-center w-9 h-9 rounded-full bg-slate-900/65 hover:bg-slate-900 text-white backdrop-blur-md transition-all shadow-md focus:outline-none cursor-pointer"
          aria-label="Close advertisement"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Ad Image Slider Header (3-second automatic rotation) */}
        <div className="relative h-56 sm:h-72 w-full bg-slate-900 overflow-hidden">
          {slides.length > 0 ? (
            slides.map((url, idx) => (
              <img
                key={`${url}-${idx}`}
                src={getAssetUrl(url) || url}
                alt={`${ad.title} ${idx + 1}`}
                className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-700 ease-in-out ${
                  idx === activeSlide ? 'opacity-100 scale-100' : 'opacity-0 scale-105 pointer-events-none'
                }`}
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src = '/banners/img2.png';
                }}
              />
            ))
          ) : (
            <img
              src={getAssetUrl(currentUrl) || currentUrl}
              alt={ad.title}
              className="w-full h-full object-cover object-center"
              onError={(e) => {
                e.target.onerror = null;
                e.target.src = '/banners/img2.png';
              }}
            />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent pointer-events-none" />

          {/* Badge */}
          {ad.badgeText && (
            <div className="absolute top-4 left-4 z-10">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider shadow-lg">
                <Sparkles className="w-3.5 h-3.5" />
                {ad.badgeText}
              </span>
            </div>
          )}

          {/* Prev / Next Controls & Slide Counter */}
          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length)}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-slate-950/55 hover:bg-slate-950/80 text-white flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Previous slide"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveSlide((prev) => (prev + 1) % slides.length)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-slate-950/55 hover:bg-slate-950/80 text-white flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Next slide"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              {/* Indicator Dots */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 bg-slate-950/45 backdrop-blur-sm px-2.5 py-1 rounded-full">
                {slides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    aria-label={`Go to slide ${idx + 1}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === activeSlide ? 'w-5 bg-amber-400' : 'w-2 bg-white/60 hover:bg-white'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-7 space-y-4">
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 leading-tight">
            {ad.title}
          </h3>

          {ad.content && (
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
              {ad.content}
            </p>
          )}

          {/* Action CTAs */}
          <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
            <Link
              to={ad.linkUrl || '/services'}
              onClick={handleClose}
              className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-primary hover:bg-blue-700 text-white font-extrabold text-sm shadow-lg hover:shadow-primary/30 transition-all group"
            >
              <span>{ad.ctaText || 'Claim Offer'}</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </Link>

            <button
              type="button"
              onClick={handleClose}
              className="w-full sm:w-auto px-4 py-3 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 font-bold text-xs transition-colors cursor-pointer"
            >
              Remind Me Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
};

export default AdvertisementModal;
