import { useEffect, useRef, type RefObject } from 'react';

/** Guarda sempre o valor mais recente numa ref, atualizada depois da renderização (nunca durante ela). */
export function useLatest<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  useEffect(() => { ref.current = value; });
  return ref;
}
