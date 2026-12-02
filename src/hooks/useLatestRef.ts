/**
 * @file useLatestRef.ts
 * @description Mantiene una referencia siempre actualizada al último valor renderizado, para
 * que callbacks de larga vida (p. ej. el bucle de p5.js) lean datos frescos sin reiniciarse.
 * @module hooks/useLatestRef
 */

import { useEffect, useRef, type RefObject } from 'react';

export function useLatestRef<T>(value: T): RefObject<T> {
  const ref = useRef<T>(value);

  useEffect(() => {
    ref.current = value;
  });

  return ref;
}
