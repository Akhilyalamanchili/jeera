"use client";
import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";

export function usePersistentState<T>(
  key: string,
  initial: T,
  parse?: (value: unknown) => T,
): [T, Dispatch<SetStateAction<T>>, boolean] {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  const fallback = useRef(initial);
  const decode = useRef(parse);
  useEffect(() => {
    fallback.current = initial;
    decode.current = parse;
  });
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) {
        setValue(fallback.current);
      } else {
        const parsed: unknown = JSON.parse(raw);
        setValue(decode.current ? decode.current(parsed) : (parsed as T));
      }
    } catch {
      setValue(fallback.current);
    }
    setReady(true);
  }, [key]);
  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* Storage can be unavailable in private or restricted contexts. */
    }
  }, [key, ready, value]);
  return [value, setValue, ready];
}

export const parseStringList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];

export const parseBoolean = (value: unknown): boolean => value === true;
