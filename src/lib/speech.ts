// Text helpers for browser speech synthesis (used by the podcast engine).

export function chunk(text: string, max = 220): string[] {
  const sentences = text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean)
  const out: string[] = []
  let buf = ''
  for (const s of sentences) {
    if ((buf + ' ' + s).trim().length > max && buf) {
      out.push(buf)
      buf = s
    } else buf = (buf + ' ' + s).trim()
  }
  if (buf) out.push(buf)
  return out
}
