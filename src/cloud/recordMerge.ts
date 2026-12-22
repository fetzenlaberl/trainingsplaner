// Merging two versions of one record that were changed on two devices (generic, for records that
// are mostly plain data). The newer version wins for single values; objects are merged key by key;
// lists of things with an `id` (reports, visits …) are joined, so nothing entered on either device
// is lost. Things removed on only one device come back (the price of never losing entered data).

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isIdList = (v: unknown): v is { id: string }[] => Array.isArray(v) && v.every((x) => isRecord(x) && typeof x.id === 'string')

/** `newer` wins over `older` where both have a value. Neither argument is changed. */
export function mergeValues(newer: unknown, older: unknown): unknown {
  if (newer === undefined) return older
  if (older === undefined) return newer
  if (isRecord(newer) && isRecord(older)) {
    const out: Record<string, unknown> = {}
    for (const key of new Set([...Object.keys(older), ...Object.keys(newer)])) out[key] = mergeValues(newer[key], older[key])
    return out
  }
  if (isIdList(newer) && isIdList(older)) {
    const olderById = new Map(older.map((x) => [x.id, x]))
    const seen = new Set(newer.map((x) => x.id))
    return [...newer.map((n) => (olderById.has(n.id) ? mergeValues(n, olderById.get(n.id)) : n)), ...older.filter((o) => !seen.has(o.id))]
  }
  return newer
}
