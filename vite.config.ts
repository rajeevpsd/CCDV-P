/// <reference types="vitest/config" />
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * `virtual:content-index` exposes a small index of chapters and questions (ids, titles,
 * domain, difficulty) so pages such as Home and Learn don't have to load the full lesson
 * and question files. It is generated from content/data at build time, so it can't drift.
 */
function contentIndex(): Plugin {
  const id = 'virtual:content-index'
  const resolved = '\0' + id
  const dataDir = resolve(import.meta.dirname, 'content/data')
  return {
    name: 'ccdvp-content-index',
    resolveId: (source) => (source === id ? resolved : undefined),
    load(loadId) {
      if (loadId !== resolved) return
      const lessonDir = resolve(dataDir, 'lessons')
      const chapters = readdirSync(lessonDir)
        .filter((f) => f.endsWith('.json'))
        .flatMap((f) => {
          this.addWatchFile(resolve(lessonDir, f))
          return JSON.parse(readFileSync(resolve(lessonDir, f), 'utf8')).chapters
        })
        .map((c: { id: string; domainId: string; order: number; title: string; parts: Record<string, { body: string }> }) => ({
          id: c.id, domainId: c.domainId, order: c.order, title: c.title,
          words: Object.values(c.parts).reduce((n, p) => n + p.body.split(/\s+/).filter(Boolean).length, 0),
        }))
        .sort((a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id))
      const qFile = resolve(dataDir, 'questions.json')
      this.addWatchFile(qFile)
      const questions = JSON.parse(readFileSync(qFile, 'utf8')).questions
        .filter((q: { status: string }) => q.status === 'validated')
        .map((q: { id: string; domainId: string; chapterId: string; difficulty: string; type: string; mockEligible: boolean }) => ({
          id: q.id, domainId: q.domainId, chapterId: q.chapterId, difficulty: q.difficulty, type: q.type, mockEligible: q.mockEligible,
        }))
      return `export const chapterIndex = ${JSON.stringify(chapters)};\nexport const questionIndex = ${JSON.stringify(questions)};\n`
    },
  }
}

// Content Security Policy for the production build only (the dev server injects inline
// scripts). The app loads nothing from other origins and calls no external APIs.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')

function securityHeaders(): Plugin {
  return {
    name: 'ccdvp-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        // Allow the small inline theme script by its hash, so no 'unsafe-inline' is needed for scripts.
        const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)
        const csp = CSP.replace("script-src 'self'", ["script-src 'self'", ...hashes].join(' '))
        return html.replace(
          '<head>',
          `<head>\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />\n    <meta name="referrer" content="no-referrer" />`,
        )
      },
    },
  }
}

export default defineConfig({
  base: '/CCDV-P/',
  plugins: [contentIndex(), securityHeaders(), react(), tailwindcss()],
  test: { include: ['src/**/*.test.ts', 'src/**/*.test.tsx'] },
})
