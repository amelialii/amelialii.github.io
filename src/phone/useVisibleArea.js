import { useEffect } from 'react';

// Keep the page in the part of the screen the keyboard leaves free.
export function useVisibleArea(ref) {
  useEffect(() => {
    const { visualViewport: area } = window;
    if (!area) return undefined;
    const page = ref.current;
    const fit = () => {
      const isKeyboardOpen = area.scale === 1 && window.innerHeight - area.height > 80;
      page.style.height = isKeyboardOpen ? `${area.height}px` : '';
      page.style.top = isKeyboardOpen ? `${area.offsetTop}px` : '';
      page.style.bottom = isKeyboardOpen ? 'auto' : '';
    };
    area.addEventListener('resize', fit);
    area.addEventListener('scroll', fit);
    return () => {
      area.removeEventListener('resize', fit);
      area.removeEventListener('scroll', fit);
    };
  }, [ref]);
}
