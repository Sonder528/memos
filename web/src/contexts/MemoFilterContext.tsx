import { uniqBy } from "lodash-es";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

export type FilterFactor =
  | "tagSearch"
  | "visibility"
  | "contentSearch"
  | "displayTime"
  | "pinned"
  | "property.hasLink"
  | "property.hasTaskList"
  | "property.hasCode";

const VALID_FILTER_FACTORS: Set<FilterFactor> = new Set([
  "tagSearch",
  "visibility",
  "contentSearch",
  "displayTime",
  "pinned",
  "property.hasLink",
  "property.hasTaskList",
  "property.hasCode",
]);

export interface MemoFilter {
  factor: FilterFactor;
  value: string;
}

export const getMemoFilterKey = (filter: MemoFilter): string => `${filter.factor}:${filter.value}`;

export const parseFilterQuery = (query: string | null): MemoFilter[] => {
  if (!query) return [];
  try {
    return query.split(",").reduce<MemoFilter[]>((acc, filterStr) => {
      if (!filterStr.trim()) return acc;
      const colonIndex = filterStr.indexOf(":");
      if (colonIndex === -1) return acc;
      const factor = filterStr.slice(0, colonIndex) as FilterFactor;
      if (!VALID_FILTER_FACTORS.has(factor)) return acc;
      const value = filterStr.slice(colonIndex + 1);
      try {
        acc.push({
          factor,
          value: decodeURIComponent(value || ""),
        });
      } catch {
        // Skip invalid URL-encoded values
      }
      return acc;
    }, []);
  } catch {
    return [];
  }
};

export const stringifyFilters = (filters: MemoFilter[]): string => {
  return filters.map((filter) => `${filter.factor}:${encodeURIComponent(filter.value)}`).join(",");
};

interface MemoFilterContextValue {
  filters: MemoFilter[];
  shortcut: string | undefined;
  hasActiveFilters: boolean;
  getFiltersByFactor: (factor: FilterFactor) => MemoFilter[];
  setFilters: (filters: MemoFilter[]) => void;
  addFilter: (filter: MemoFilter) => void;
  removeFilter: (predicate: (f: MemoFilter) => boolean) => void;
  removeFiltersByFactor: (factor: FilterFactor) => void;
  clearAllFilters: () => void;
  setShortcut: (shortcut?: string) => void;
  hasFilter: (filter: MemoFilter) => boolean;
}

const MemoFilterContext = createContext<MemoFilterContextValue | null>(null);

const SHORTCUT_PARAM = "shortcut";
const FILTER_PARAM = "filter";

export function MemoFilterProvider({ children }: { children: ReactNode }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const lastSyncedFilterUrlRef = useRef("");
  const lastSyncedFilterStoreRef = useRef("");
  const lastSyncedShortcutUrlRef = useRef<string | undefined>(undefined);
  const lastSyncedShortcutStoreRef = useRef<string | undefined>(undefined);

  const [filters, setFiltersState] = useState<MemoFilter[]>(() => {
    return parseFilterQuery(searchParams.get(FILTER_PARAM));
  });
  const [shortcut, setShortcutState] = useState<string | undefined>(() => {
    const shortcutParam = searchParams.get(SHORTCUT_PARAM);
    return shortcutParam || undefined;
  });

  useEffect(() => {
    const filterParam = searchParams.get(FILTER_PARAM) || "";
    if (filterParam !== lastSyncedFilterUrlRef.current) {
      lastSyncedFilterUrlRef.current = filterParam;
      const newFilters = parseFilterQuery(filterParam);
      setFiltersState(newFilters);
      lastSyncedFilterStoreRef.current = stringifyFilters(newFilters);
    }

    const shortcutParam = searchParams.get(SHORTCUT_PARAM);
    const shortcutValue = shortcutParam || undefined;
    if (shortcutValue !== lastSyncedShortcutUrlRef.current) {
      lastSyncedShortcutUrlRef.current = shortcutValue;
      setShortcutState(shortcutValue);
      lastSyncedShortcutStoreRef.current = shortcutValue;
    }
  }, [searchParams]);

  useEffect(() => {
    const storeString = stringifyFilters(filters);
    if (storeString !== lastSyncedFilterStoreRef.current && storeString !== lastSyncedFilterUrlRef.current) {
      lastSyncedFilterStoreRef.current = storeString;
      const newParams = new URLSearchParams(searchParams);
      if (filters.length > 0) {
        newParams.set(FILTER_PARAM, storeString);
      } else {
        newParams.delete(FILTER_PARAM);
      }
      setSearchParams(newParams, { replace: true });
      lastSyncedFilterUrlRef.current = filters.length > 0 ? storeString : "";
    }
  }, [filters, searchParams, setSearchParams]);

  useEffect(() => {
    if (shortcut !== lastSyncedShortcutStoreRef.current && shortcut !== lastSyncedShortcutUrlRef.current) {
      lastSyncedShortcutStoreRef.current = shortcut;
      const newParams = new URLSearchParams(searchParams);
      if (shortcut !== undefined && shortcut !== "") {
        newParams.set(SHORTCUT_PARAM, shortcut);
      } else {
        newParams.delete(SHORTCUT_PARAM);
      }
      setSearchParams(newParams, { replace: true });
      lastSyncedShortcutUrlRef.current = shortcut;
    }
  }, [shortcut, searchParams, setSearchParams]);

  const getFiltersByFactor = useCallback((factor: FilterFactor) => filters.filter((f) => f.factor === factor), [filters]);

  const setFilters = useCallback((newFilters: MemoFilter[]) => {
    setFiltersState(newFilters);
  }, []);

  const addFilter = useCallback((filter: MemoFilter) => {
    setFiltersState((prev) => uniqBy([...prev, filter], getMemoFilterKey));
  }, []);

  const removeFilter = useCallback((predicate: (f: MemoFilter) => boolean) => {
    setFiltersState((prev) => prev.filter((f) => !predicate(f)));
  }, []);

  const removeFiltersByFactor = useCallback((factor: FilterFactor) => {
    setFiltersState((prev) => prev.filter((f) => f.factor !== factor));
  }, []);

  const clearAllFilters = useCallback(() => {
    setFiltersState([]);
    setShortcutState(undefined);
  }, []);

  const setShortcut = useCallback((newShortcut?: string) => {
    setShortcutState(newShortcut);
    if (newShortcut !== undefined) {
      setFiltersState((prev) => prev.filter((f) => f.factor !== "contentSearch"));
    }
  }, []);

  const hasFilter = useCallback((filter: MemoFilter) => filters.some((f) => getMemoFilterKey(f) === getMemoFilterKey(filter)), [filters]);

  const hasActiveFilters = filters.length > 0 || shortcut !== undefined;

  return (
    <MemoFilterContext.Provider
      value={{
        filters,
        shortcut,
        hasActiveFilters,
        getFiltersByFactor,
        setFilters,
        addFilter,
        removeFilter,
        removeFiltersByFactor,
        clearAllFilters,
        setShortcut,
        hasFilter,
      }}
    >
      {children}
    </MemoFilterContext.Provider>
  );
}

export function useMemoFilterContext() {
  const context = useContext(MemoFilterContext);
  if (!context) {
    throw new Error("useMemoFilterContext must be used within MemoFilterProvider");
  }
  return context;
}

// Alias for backwards compatibility during migration
export const useMemoFilter = useMemoFilterContext;
