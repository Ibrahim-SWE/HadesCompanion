export function triStateToBits(value: boolean | null): bigint {
  if (value === true) return 1n;
  if (value === false) return 2n;
  return 0n;
}

export function triStateFromBits(bits: bigint): boolean | null {
  if (bits === 1n) return true;
  if (bits === 2n) return false;
  return null;
}

export function base36ToBigInt(token: string): bigint {
  let result = 0n;
  for (const char of token) {
    result = result * 36n + BigInt(parseInt(char, 36));
  }
  return result;
}

export function setMaskBits(
  mask: bigint,
  offset: bigint,
  values: readonly string[],
  indexMap: ReadonlyMap<string, number>,
): bigint {
  let next = mask;
  for (const value of values) {
    const index = indexMap.get(value);
    if (index !== undefined) next |= 1n << (offset + BigInt(index));
  }
  return next;
}

export function readMaskBits(
  mask: bigint,
  offset: bigint,
  values: readonly string[],
): string[] {
  const selected: string[] = [];
  values.forEach((value, index) => {
    if (mask & (1n << (offset + BigInt(index)))) selected.push(value);
  });
  return selected;
}

export function setTriStateMaskBits<K extends string>(
  mask: bigint,
  offset: bigint,
  keys: readonly K[],
  filters: Record<K, boolean | null>,
): bigint {
  let next = mask;
  keys.forEach((key, index) => {
    next |= triStateToBits(filters[key]) << (offset + BigInt(index * 2));
  });
  return next;
}

export function readTriStateMaskBits<K extends string>(
  mask: bigint,
  offset: bigint,
  keys: readonly K[],
): Record<K, boolean | null> {
  const triStates = {} as Record<K, boolean | null>;
  keys.forEach((key, index) => {
    const bits = (mask >> (offset + BigInt(index * 2))) & 3n;
    triStates[key] = triStateFromBits(bits);
  });
  return triStates;
}

export function encodeMaskToken(mask: bigint): string {
  return mask === 0n ? "" : mask.toString(36);
}

export function decodeMaskToken(token: string, maxMask: bigint): bigint | null {
  const trimmed = token.trim().toLowerCase();
  if (!trimmed || !/^[0-9a-z]+$/.test(trimmed)) return null;
  const mask = base36ToBigInt(trimmed);
  return mask > maxMask ? null : mask;
}

export function triStateLabel(
  name: string,
  value: boolean | null,
): string | null {
  if (value === null) return null;
  return value ? name : `not ${name}`;
}

export function joinCapped(values: readonly string[], max = 3): string {
  if (values.length <= max) return values.join(", ");
  return `${values.slice(0, max).join(", ")} ...`;
}

export function arraysEqual<T>(a: readonly T[], b: readonly T[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((value, index) => value === b[index]);
}

export function serializeFilterSearchParams(
  filterParam: string,
  searchParam: string,
  code: string,
  searchQuery: string,
): URLSearchParams {
  const params = new URLSearchParams();
  if (code) params.set(filterParam, code);
  const search = searchQuery.trim();
  if (search) params.set(searchParam, search);
  return params;
}

export function buildFilterReplaceHref(
  pathname: string,
  params: URLSearchParams,
): string {
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function formatBoonShareSummary(
  heading: string,
  parts: readonly string[],
  searchQuery: string,
  resultCount?: number,
): string {
  const allParts = [...parts];
  const search = searchQuery.trim();
  if (search) allParts.push(`search: ${search}`);
  const filterText =
    allParts.length > 0 ? allParts.join(" — ") : "filtered list";
  const countText =
    resultCount !== undefined ? ` — ${resultCount} results` : "";
  return `${heading} — ${filterText}${countText}`;
}
