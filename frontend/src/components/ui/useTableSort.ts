import { useMemo, useState } from 'react';

export type SortDirection = 'asc' | 'desc';
export type SortableValue = string | number | boolean | null | undefined;

const spanishCollator = new Intl.Collator('es-VE', {
  numeric: true,
  sensitivity: 'base',
});

export function useTableSort<T, K extends string>(
  items: T[],
  accessors: Record<K, (item: T) => SortableValue>,
  initialKey: NoInfer<K> | null = null,
  initialDirection: SortDirection = 'asc',
) {
  const [sortKey, setSortKey] = useState<K | null>(initialKey);
  const [sortDirection, setSortDirection] = useState<SortDirection>(initialDirection);

  function toggleSort(key: K) {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  }

  const sortedItems = useMemo(() => {
    if (!sortKey) return items;
    const accessor = accessors[sortKey];
    if (!accessor) return items;

    const factor = sortDirection === 'asc' ? 1 : -1;

    return [...items].sort((a, b) => {
      const valA = accessor(a);
      const valB = accessor(b);

      if (valA == null && valB == null) return 0;
      if (valA == null) return 1;
      if (valB == null) return -1;

      if (typeof valA === 'number' && typeof valB === 'number') {
        return (valA - valB) * factor;
      }

      if (typeof valA === 'boolean' && typeof valB === 'boolean') {
        return (Number(valA) - Number(valB)) * factor;
      }

      return spanishCollator.compare(String(valA), String(valB)) * factor;
    });
  }, [items, accessors, sortKey, sortDirection]);

  return {
    sortedItems,
    sortKey,
    sortDirection,
    toggleSort,
  };
}
