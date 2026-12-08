// Types mirror the JSON schemas in content/schemas. The JSON files are the source of truth.

export type DomainId = 'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6' | 'D7' | 'D8'
export type CoverageStatus = 'COMPLETE' | 'PARTIAL' | 'GAP' | 'UNVERIFIED'

export interface GapTopic {
  topic: string
  severity: string
  closingSourceIds: string[]
}

export interface Domain {
  id: DomainId
  number: number
  officialName: string
  weightPercent: number
  scopeInGuide: string[]
  examGuideRef: string
  coverageStatus: CoverageStatus
  studyPriority: string
  tutorialFile?: string
  gapTopics?: GapTopic[]
}

export type SourceLabel =
  | 'EXAM GUIDE'
  | 'LEARNING MODULE'
  | 'OFFICIAL ANTHROPIC DOCS'
  | 'EDUCATIONAL INFERENCE'
  | 'SOURCE GAP'
  | 'EXTERNAL STANDARD'

export interface Source {
  id: string
  label: SourceLabel
  document: string
  location?: string
  url?: string
  domainIds: DomainId[]
  topics?: string[]
  status: string
  verifiedOn?: string
}

export type LessonPartKey =
  | 'whatToKnow'
  | 'whyItMatters'
  | 'developerConcepts'
  | 'howItWorks'
  | 'example'
  | 'decisionFramework'
  | 'tradeOffs'
  | 'examSignals'
  | 'commonTraps'
  | 'mustRemember'
  | 'quickRecall'
  | 'knowledgeChecks'

export interface LessonPart {
  body: string
  sourceIds: string[]
  timeSensitive?: boolean
  verifiedOn?: string
  language?: string
}

export interface Chapter {
  id: string
  domainId: DomainId
  order: number
  status: 'draft' | 'validated'
  title: string
  parts: Record<LessonPartKey, LessonPart>
}

export interface QuestionOption {
  id: 'A' | 'B' | 'C' | 'D' | 'E' | 'F'
  text: string
  isCorrect: boolean
  rationale: string
}

export interface Question {
  id: string
  domainId: DomainId
  chapterId: string
  difficulty: 'foundation' | 'intermediate' | 'advanced'
  type: 'single' | 'multiple'
  selectCount: number
  scenario: string
  stem: string
  options: QuestionOption[]
  explanation: string
  developerDecision: string
  examLesson: string
  sourceIds: string[]
  status: 'draft' | 'validated' | 'retired'
  mockEligible: boolean
  dependsOnTimeSensitiveFact?: boolean
  /** Date a time-sensitive fact was last re-checked against current docs. */
  factsVerifiedOn?: string
}

/** Light index entries, generated at build time (see vite.config.ts). */
export type ChapterMeta = Pick<Chapter, 'id' | 'domainId' | 'order' | 'title'> & { words?: number }
export type QuestionMeta = Pick<Question, 'id' | 'domainId' | 'chapterId' | 'difficulty' | 'type' | 'mockEligible'>

export interface GlossaryTerm {
  id: string
  term: string
  definition: string
  developerNote?: string
  domainIds: DomainId[]
  relatedTermIds?: string[]
  confusedWith?: { termId: string; distinction: string }[]
  sourceIds: string[]
}
