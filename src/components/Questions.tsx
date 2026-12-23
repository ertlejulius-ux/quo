import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useQuestions } from '@/lib/questions';

// Opens the open questions once, when the app is on Today and nothing else is going on.
export function Questions() {
  const { open } = useQuestions();
  const pathname = usePathname();
  const shown = useRef(false);
  const due = open.join(',');
  useEffect(() => {
    if (!due || shown.current || pathname !== '/') return;
    // A moment later: right after the start the page may still be on its way in.
    const timer = setTimeout(() => {
      shown.current = true;
      router.push({ pathname: '/ask', params: { about: due } });
    }, 700);
    return () => clearTimeout(timer);
  }, [due, pathname]);
  return null;
}
