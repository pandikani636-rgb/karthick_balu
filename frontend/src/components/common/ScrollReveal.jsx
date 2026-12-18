import React, { useEffect, useRef, useState } from 'react';

/**
 * Lightweight IntersectionObserver-driven reveal wrapper for smooth,
 * subtle box and section animations on scroll.
 */
export const ScrollReveal = ({
  children,
  className = '',
  delay = 0,
  variant = 'up',
}) => {
  const ref = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return undefined;
    }

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setIsVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(node);
        }
      },
      {
        threshold: 0.08,
        rootMargin: '0px 0px -30px 0px',
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const hiddenTransform =
    variant === 'scale'
      ? 'opacity-0 scale-[0.96] translate-y-2'
      : variant === 'left'
        ? 'opacity-0 -translate-x-4'
        : variant === 'right'
          ? 'opacity-0 translate-x-4'
          : 'opacity-0 translate-y-4 scale-[0.985]';

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`scroll-reveal-box transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
        isVisible ? 'opacity-100 translate-y-0 translate-x-0 scale-100' : hiddenTransform
      } ${className}`}
    >
      {children}
    </div>
  );
};
