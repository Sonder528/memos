import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

const SCROLL_POSITION_KEY = "memos-scroll-position";
const MAX_STORED_ENTRIES = 20;

interface ScrollPositionState {
  pathname: string;
  search: string;
  scrollY: number;
  timestamp: number;
}

const getStoredPositions = (): Record<string, ScrollPositionState> => {
  try {
    const stored = sessionStorage.getItem(SCROLL_POSITION_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
};

const setStoredPositions = (positions: Record<string, ScrollPositionState>) => {
  try {
    const entries = Object.entries(positions)
      .sort((a, b) => b[1].timestamp - a[1].timestamp)
      .slice(0, MAX_STORED_ENTRIES);
    const trimmed: Record<string, ScrollPositionState> = {};
    for (const [key, value] of entries) {
      trimmed[key] = value;
    }
    sessionStorage.setItem(SCROLL_POSITION_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage errors
  }
};

const getPageKey = (pathname: string, search: string): string => {
  return `${pathname}${search}`;
};

interface UseScrollPositionOptions {
  enabled?: boolean;
  autoSave?: boolean;
  autoRestore?: boolean;
  restoreDelay?: number;
}

interface UseScrollPositionResult {
  saveScrollPosition: () => void;
  restoreScrollPosition: () => boolean;
  clearScrollPosition: () => void;
  hasSavedPosition: () => boolean;
  getSavedScrollY: () => number;
  isRestored: boolean;
}

export const useScrollPosition = (options: UseScrollPositionOptions = {}): UseScrollPositionResult => {
  const { enabled = true, autoSave = true, autoRestore = true, restoreDelay = 100 } = options;
  const location = useLocation();
  const lastRestoreRef = useRef<{ pathname: string; search: string } | null>(null);
  const [isRestored, setIsRestored] = useState(false);
  const saveTimeoutRef = useRef<number | null>(null);

  const saveScrollPosition = () => {
    if (!enabled) return;
    const positions = getStoredPositions();
    const key = getPageKey(location.pathname, location.search);
    positions[key] = {
      pathname: location.pathname,
      search: location.search,
      scrollY: window.scrollY,
      timestamp: Date.now(),
    };
    setStoredPositions(positions);
  };

  const throttledSaveScrollPosition = () => {
    if (saveTimeoutRef.current !== null) {
      clearTimeout(saveTimeoutRef.current);
    }
    saveTimeoutRef.current = window.setTimeout(() => {
      saveScrollPosition();
    }, 100);
  };

  const restoreScrollPosition = (): boolean => {
    if (!enabled) return false;

    const key = getPageKey(location.pathname, location.search);

    if (lastRestoreRef.current?.pathname === location.pathname && lastRestoreRef.current?.search === location.search) {
      return false;
    }

    const positions = getStoredPositions();
    const saved = positions[key];

    if (saved !== undefined && saved.scrollY > 0) {
      window.scrollTo({
        top: saved.scrollY,
        behavior: "auto",
      });
      lastRestoreRef.current = {
        pathname: location.pathname,
        search: location.search,
      };
      setIsRestored(true);
      return true;
    }

    lastRestoreRef.current = {
      pathname: location.pathname,
      search: location.search,
    };
    setIsRestored(true);
    return false;
  };

  const hasSavedPosition = (): boolean => {
    if (!enabled) return false;
    const key = getPageKey(location.pathname, location.search);
    const positions = getStoredPositions();
    return positions[key] !== undefined && positions[key].scrollY > 0;
  };

  const getSavedScrollY = (): number => {
    if (!enabled) return 0;
    const key = getPageKey(location.pathname, location.search);
    const positions = getStoredPositions();
    return positions[key]?.scrollY ?? 0;
  };

  const clearScrollPosition = () => {
    const positions = getStoredPositions();
    const key = getPageKey(location.pathname, location.search);
    delete positions[key];
    setStoredPositions(positions);
    lastRestoreRef.current = null;
    setIsRestored(false);
  };

  useEffect(() => {
    if (!enabled || !autoSave) return;

    const handleBeforeUnload = () => {
      saveScrollPosition();
    };

    const handleScroll = () => {
      throttledSaveScrollPosition();
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("scroll", handleScroll);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("scroll", handleScroll);
      if (saveTimeoutRef.current !== null) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [enabled, autoSave, location.pathname, location.search]);

  useEffect(() => {
    if (!enabled || !autoRestore || isRestored) return;

    const timer = setTimeout(() => {
      restoreScrollPosition();
    }, restoreDelay);

    return () => clearTimeout(timer);
  }, [enabled, autoRestore, isRestored, restoreDelay]);

  useEffect(() => {
    lastRestoreRef.current = null;
    setIsRestored(false);
  }, [location.pathname, location.search]);

  return {
    saveScrollPosition,
    restoreScrollPosition,
    clearScrollPosition,
    hasSavedPosition,
    getSavedScrollY,
    isRestored,
  };
};

export default useScrollPosition;
