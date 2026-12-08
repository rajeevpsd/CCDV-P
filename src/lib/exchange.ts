// Progress export / import in the ccdvp-progress-v1 format (content/schemas/progress-export.schema.json).
// Import is validated field by field; nothing invalid is written, and unknown IDs are reported.
import type { DomainId } from '../types/content'
import type { AnswerMode, AnswerRecord, BookmarkRecord, ChapterRecord, MockAttempt } from './db.ts'
import { isSavedPlan, type SavedPlan } from './plans.ts'

export const FORMAT = 'ccdvp-progress-v1'

export interface FocusReport {
  id: string
  label?: string
  source?: 'file' | 'manual' | 'app'
  importedAt?: string
  takenOn: string
  scaledScore?: number
  domainPercentCorrect: Partial<Record<DomainId, number>>
}

export interface ProgressExport {
  format: typeof FORMAT
  exportedAt: string
  attempts: Omit<AnswerRecord, 'id'>[]
  chapterProgress?: ChapterRecord[]
  bookmarks?: string[]
  mockAttempts?: MockAttempt[]
  focusReports?: FocusReport[]
  settings?: { examDate?: string; tutorProjectUrl?: string; studyPlan?: SavedPlan; labDone?: string[]; last24Checked?: string[] }
}

export interface ImportResult {
  data: ProgressExport | null
  errors: string[]
  warnings: string[]
}

export interface KnownIds {
  questions: Map<string, { domainId: string; chapterId: string }>
  chapters: Set<string>
}
const MODES: AnswerMode[] = ['practice', 'mock-exam', 'mock-coach', 'diagnostic']
const OPTION = /^[A-F]$/
const DOMAIN = /^D[1-8]$/
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isDateTime = (v: unknown) => typeof v === 'string' && !Number.isNaN(Date.parse(v)) && /^\d{4}-\d{2}-\d{2}T/.test(v)
const isIdList = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 500 && v.every((x) => typeof x === 'string' && /^[A-Za-z0-9-]{1,40}$/.test(x))
export const isIsoDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))

export function buildExport(s: { answers: AnswerRecord[]; chapters: Record<string, ChapterRecord>; bookmarks: Set<string>; mocks: MockAttempt[]; settings: Record<string, unknown> }): ProgressExport {
  const settings: ProgressExport['settings'] = {}
  if (typeof s.settings.examDate === 'string') settings.examDate = s.settings.examDate
  if (typeof s.settings.tutorProjectUrl === 'string') settings.tutorProjectUrl = s.settings.tutorProjectUrl
  if (isSavedPlan(s.settings.studyPlan)) settings.studyPlan = s.settings.studyPlan
  if (isIdList(s.settings.labDone)) settings.labDone = s.settings.labDone
  if (isIdList(s.settings.last24Checked)) settings.last24Checked = s.settings.last24Checked
  return {
    format: FORMAT,
    exportedAt: new Date().toISOString(),
    attempts: s.answers.map(({ id: _id, ...rest }) => rest),
    chapterProgress: Object.values(s.chapters),
    bookmarks: [...s.bookmarks],
    mockAttempts: s.mocks,
    focusReports: Array.isArray(s.settings.focusReports) ? (s.settings.focusReports as FocusReport[]) : [],
    settings,
  }
}

export function validateFocusReport(v: unknown, where: string, errors: string[]): FocusReport | null {
  const start = errors.length
  if (!isObj(v)) {
    errors.push(`${where}: must be an object`)
    return null
  }
  const pctObj = v.domainPercentCorrect
  if (!isIsoDate(v.takenOn)) errors.push(`${where}.takenOn: use a date like 2026-12-20`)
  if (v.scaledScore !== undefined && !(Number.isInteger(v.scaledScore) && (v.scaledScore as number) >= 100 && (v.scaledScore as number) <= 1000)) errors.push(`${where}.scaledScore: must be a whole number from 100 to 1000`)
  if (!isObj(pctObj) || !Object.keys(pctObj).length) errors.push(`${where}.domainPercentCorrect: needs at least one domain, for example {"D1": 68}`)
  else
    for (const [k, val] of Object.entries(pctObj)) {
      if (!DOMAIN.test(k)) errors.push(`${where}.domainPercentCorrect: "${k}" is not a domain (D1 to D8)`)
      if (typeof val !== 'number' || val < 0 || val > 100) errors.push(`${where}.domainPercentCorrect.${k}: must be a number from 0 to 100`)
    }
  if (errors.length > start) return null
  return {
    id: typeof v.id === 'string' ? v.id : `report-${v.takenOn}`,
    label: typeof v.label === 'string' ? v.label : undefined,
    source: v.source === 'manual' || v.source === 'app' ? v.source : 'file',
    importedAt: typeof v.importedAt === 'string' ? v.importedAt : new Date().toISOString(),
    takenOn: v.takenOn as string,
    scaledScore: v.scaledScore as number | undefined,
    domainPercentCorrect: pctObj as FocusReport['domainPercentCorrect'],
  }
}

export function validateImport(raw: unknown, known: KnownIds): ImportResult {
  const errors: string[] = []
  const warnings: string[] = []
  if (!isObj(raw)) return { data: null, errors: ['The file is not a JSON object.'], warnings }
  if (raw.format !== FORMAT) return { data: null, errors: [`"format" must be "${FORMAT}". This doesn't look like a CCDV-P Trainer progress file.`], warnings }
  if (!Array.isArray(raw.attempts)) errors.push('"attempts" must be an array.')

  const attempts: ProgressExport['attempts'] = []
  ;(Array.isArray(raw.attempts) ? raw.attempts : []).forEach((a, i) => {
    const w = `attempts[${i}]`
    if (!isObj(a)) return errors.push(`${w}: must be an object`)
    const q = typeof a.questionId === 'string' ? known.questions.get(a.questionId) : undefined
    if (typeof a.questionId !== 'string') return errors.push(`${w}.questionId is missing`)
    if (!q) return warnings.push(`${w}: question ${a.questionId} isn't in this version of the bank, skipped`)
    if (a.domainId !== q.domainId) errors.push(`${w}.domainId: ${String(a.domainId)} doesn't match ${a.questionId} (${q.domainId})`)
    if (!isDateTime(a.answeredAt)) errors.push(`${w}.answeredAt: must be an ISO date-time`)
    if (!Array.isArray(a.selectedOptionIds) || !a.selectedOptionIds.every((o) => typeof o === 'string' && OPTION.test(o))) errors.push(`${w}.selectedOptionIds: must be option letters A to F`)
    if (typeof a.correct !== 'boolean') errors.push(`${w}.correct: must be true or false`)
    if (!MODES.includes(a.mode as AnswerMode)) errors.push(`${w}.mode: must be one of ${MODES.join(', ')}`)
    attempts.push({
      questionId: a.questionId,
      domainId: q.domainId as DomainId,
      chapterId: q.chapterId,
      selectedOptionIds: (a.selectedOptionIds as string[]) ?? [],
      correct: a.correct as boolean,
      mode: a.mode as AnswerMode,
      answeredAt: a.answeredAt as string,
      ...(typeof a.mockAttemptId === 'string' ? { mockAttemptId: a.mockAttemptId } : {}),
    })
  })

  const chapterProgress: ChapterRecord[] = []
  if (raw.chapterProgress !== undefined) {
    if (!Array.isArray(raw.chapterProgress)) errors.push('"chapterProgress" must be an array.')
    else
      raw.chapterProgress.forEach((c, i) => {
        const w = `chapterProgress[${i}]`
        if (!isObj(c) || typeof c.chapterId !== 'string') return errors.push(`${w}.chapterId is missing`)
        if (!known.chapters.has(c.chapterId)) return warnings.push(`${w}: chapter ${c.chapterId} doesn't exist, skipped`)
        for (const k of ['completedAt', 'lastOpenedAt', 'listenedAt'] as const) if (c[k] !== undefined && !isDateTime(c[k])) errors.push(`${w}.${k}: must be an ISO date-time`)
        chapterProgress.push({
          chapterId: c.chapterId,
          lastOpenedAt: (c.lastOpenedAt as string) ?? (c.completedAt as string) ?? new Date().toISOString(),
          ...(c.completedAt ? { completedAt: c.completedAt as string } : {}),
          ...(c.listenedAt ? { listenedAt: c.listenedAt as string } : {}),
        })
      })
  }

  const bookmarks: string[] = []
  if (raw.bookmarks !== undefined) {
    if (!Array.isArray(raw.bookmarks)) errors.push('"bookmarks" must be an array of question IDs.')
    else for (const b of raw.bookmarks) typeof b === 'string' && known.questions.has(b) ? bookmarks.push(b) : warnings.push(`bookmark ${String(b)} isn't a known question, skipped`)
  }

  const mockAttempts: MockAttempt[] = []
  if (raw.mockAttempts !== undefined) {
    if (!Array.isArray(raw.mockAttempts)) errors.push('"mockAttempts" must be an array.')
    else
      raw.mockAttempts.forEach((m, i) => {
        const w = `mockAttempts[${i}]`
        if (!isObj(m) || typeof m.id !== 'string' || !Array.isArray(m.questionIds) || !isObj(m.responses) || !['exam', 'coach'].includes(m.mode as string) || !['active', 'submitted'].includes(m.status as string)) return errors.push(`${w}: missing or invalid id, mode, status, questionIds or responses`)
        const unknown = (m.questionIds as unknown[]).filter((q) => typeof q !== 'string' || !known.questions.has(q))
        if (unknown.length) return warnings.push(`${w}: refers to ${unknown.length} unknown question(s), skipped`)
        mockAttempts.push(m as unknown as MockAttempt)
      })
  }

  const focusReports: FocusReport[] = []
  if (raw.focusReports !== undefined) {
    if (!Array.isArray(raw.focusReports)) errors.push('"focusReports" must be an array.')
    else raw.focusReports.forEach((r, i) => { const fr = validateFocusReport(r, `focusReports[${i}]`, errors); if (fr) focusReports.push(fr) })
  }
  if (raw.officialScoreReport !== undefined) {
    const fr = validateFocusReport(raw.officialScoreReport, 'officialScoreReport', errors)
    if (fr) focusReports.push({ ...fr, id: `official-${fr.takenOn}`, label: 'Official score report' })
  }

  const settings: ProgressExport['settings'] = {}
  if (isObj(raw.settings)) {
    if (raw.settings.examDate !== undefined) isIsoDate(raw.settings.examDate) ? (settings.examDate = raw.settings.examDate as string) : errors.push('settings.examDate: use a date like 2026-12-20')
    if (raw.settings.studyPlan !== undefined) isSavedPlan(raw.settings.studyPlan) ? (settings.studyPlan = raw.settings.studyPlan) : errors.push('settings.studyPlan: needs length 14 or 30, a startDate like 2026-12-20, and a list of done day numbers')
    if (raw.settings.labDone !== undefined) isIdList(raw.settings.labDone) ? (settings.labDone = raw.settings.labDone) : errors.push('settings.labDone: must be a list of exercise IDs')
    if (raw.settings.last24Checked !== undefined) isIdList(raw.settings.last24Checked) ? (settings.last24Checked = raw.settings.last24Checked) : errors.push('settings.last24Checked: must be a list of checklist item IDs')
    if (raw.settings.tutorProjectUrl !== undefined) isTutorUrl(raw.settings.tutorProjectUrl) ? (settings.tutorProjectUrl = raw.settings.tutorProjectUrl as string) : errors.push('settings.tutorProjectUrl: must be an https://claude.ai/ link')
  }

  if (errors.length) return { data: null, errors, warnings }
  return {
    data: { format: FORMAT, exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '', attempts, chapterProgress, bookmarks, mockAttempts, focusReports, settings },
    errors,
    warnings,
  }
}

export function isTutorUrl(v: unknown): v is string {
  if (typeof v !== 'string') return false
  try {
    const u = new URL(v)
    return u.protocol === 'https:' && (u.hostname === 'claude.ai' || u.hostname.endsWith('.claude.ai'))
  } catch {
    return false
  }
}

export function mergeAnswers(existing: Omit<AnswerRecord, 'id'>[], incoming: Omit<AnswerRecord, 'id'>[]): Omit<AnswerRecord, 'id'>[] {
  const key = (a: Omit<AnswerRecord, 'id'>) => `${a.questionId}|${a.answeredAt}`
  const seen = new Set(existing.map(key))
  return incoming.filter((a) => !seen.has(key(a)))
}

export type { BookmarkRecord }
