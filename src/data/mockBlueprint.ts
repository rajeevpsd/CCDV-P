import type { Domain, DomainId } from '../types/content'

/**
 * Allocate `total` mock-exam items across domains by official weight,
 * using the largest-remainder method so the counts always sum to `total`.
 */
export function allocateByWeight(domains: Pick<Domain, 'id' | 'weightPercent'>[], total: number): Record<DomainId, number> {
  const exact = domains.map((d) => ({ id: d.id, exact: (d.weightPercent / 100) * total }))
  const result = Object.fromEntries(exact.map((e) => [e.id, Math.floor(e.exact)])) as Record<DomainId, number>
  let remaining = total - Object.values(result).reduce((a, b) => a + b, 0)
  const byRemainder = exact
    .map((e) => ({ id: e.id, rem: e.exact - Math.floor(e.exact) }))
    .sort((a, b) => b.rem - a.rem || a.id.localeCompare(b.id))
  for (const { id } of byRemainder) {
    if (remaining <= 0) break
    result[id] += 1
    remaining -= 1
  }
  return result
}
