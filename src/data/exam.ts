// Exam facts from the official CCDV-P Exam Guide v1.0 (effective November 2026).
// Source: SRC-EG-p03 (§4 Exam Details at a Glance) and SRC-EG-p11 (§8 How the Exam Is Scored).
export const exam = {
  name: 'Claude Certified Developer Professional',
  code: 'CCDV-P',
  totalItems: 70,
  scoredItems: 60,
  unscoredItems: 10,
  durationMinutes: 120,
  passingScore: 720,
  scoreScaleMax: 1000,
  itemFormats: ['Scenario-based multiple choice', 'Multiple response'],
  sourceIds: ['SRC-EG-p03', 'SRC-EG-p11'],
} as const

// Study readiness thresholds are educational heuristics (Project Instructions §14),
// not a conversion of the official scaled passing score.
export const readinessThresholds = { ready: 75, review: 70 } as const
