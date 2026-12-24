import { useCallback, useEffect, useRef, useState } from 'react';
import { INACTIVITY_TIMEOUT_MS, INACTIVITY_WARNING_MS } from '../lib/constants';

interface UseInactivityLockOptions {
  enabled: boolean;
  onTimeout: () => void;
}

export function useInactivityLock({ enabled, onTimeout }: UseInactivityLockOptions) {
  const [showWarning, setShowWarning] = useState(false);
  const [remainingMs, setRemainingMs] = useState(INACTIVITY_WARNING_MS);

  const lastActivityRef = useRef<number>(Date.now());
  const warningShownRef = useRef<boolean>(false);
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  const resetTimer = useCallback(() => {
    lastActivityRef.current = Date.now();
    if (warningShownRef.current) {
      warningShownRef.current = false;
      setShowWarning(false);
    }
    setRemainingMs(INACTIVITY_WARNING_MS);
  }, []);

  useEffect(() => {
    if (!enabled) {
      warningShownRef.current = false;
      setShowWarning(false);
      setRemainingMs(INACTIVITY_WARNING_MS);
      return;
    }

    lastActivityRef.current = Date.now();
    let lastTouchThrottle = 0;

    const handleActivity = () => {
      // Once warning dialog is open, require explicit button click to stay signed in
      if (warningShownRef.current) return;
      const now = Date.now();
      if (now - lastTouchThrottle < 1000) return;
      lastTouchThrottle = now;
      lastActivityRef.current = now;
    };

    const events: (keyof WindowEventMap)[] = [
      'pointerdown',
      'keydown',
      'scroll',
      'touchstart',
      'mousemove',
    ];
    events.forEach((evt) => window.addEventListener(evt, handleActivity, { passive: true }));

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const left = INACTIVITY_TIMEOUT_MS - elapsed;

      if (left <= 0) {
        window.clearInterval(interval);
        warningShownRef.current = false;
        setShowWarning(false);
        onTimeoutRef.current();
        return;
      }

      if (left <= INACTIVITY_WARNING_MS) {
        if (!warningShownRef.current) {
          warningShownRef.current = true;
          setShowWarning(true);
        }
        setRemainingMs(left);
      }
    }, 1000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, handleActivity));
      window.clearInterval(interval);
    };
  }, [enabled]);

  return {
    showWarning,
    remainingMs,
    staySignedIn: resetTimer,
  };
}
