"use client";
import {
  useCallback,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  applyProjectOrder,
  moveProjectId,
  type DropPosition,
} from "@/lib/project-order";

const CHANGE_EVENT = "jeera:project-order";

function parseOrder(raw: string): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function writeOrder(key: string, order: string[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(order));
  } catch {
    /* Storage can be unavailable in private or restricted contexts. */
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: key }));
}

export function useProjectOrder<T extends { id: string }>(
  projects: T[],
  scope: string,
) {
  const key = "jeera:project-order:" + scope;
  const subscribe = useCallback(
    (onChange: () => void) => {
      window.addEventListener(CHANGE_EVENT, onChange);
      window.addEventListener("storage", onChange);
      return () => {
        window.removeEventListener(CHANGE_EVENT, onChange);
        window.removeEventListener("storage", onChange);
      };
    },
    [],
  );
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.localStorage.getItem(key) ?? "";
      } catch {
        return "";
      }
    },
    () => "",
  );
  const order = useMemo(() => parseOrder(raw), [raw]);
  const ordered = useMemo(
    () => applyProjectOrder(projects, order),
    [projects, order],
  );
  const move = useCallback(
    (source: string, target: string, position: DropPosition) => {
      const next = moveProjectId(
        ordered.map((project) => project.id),
        source,
        target,
        position,
      );
      writeOrder(key, next);
    },
    [key, ordered],
  );
  return { ordered, move };
}
