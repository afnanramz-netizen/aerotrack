'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';

/**
 * Measures an element's content width and keeps it current, so SVG charts
 * can be drawn at real pixel size (text stays readable on phones instead of
 * being scaled down with a viewBox). Width is 0 until first measured.
 */
export function useElementWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (element === null) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, width];
}
