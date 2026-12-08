declare module 'virtual:content-index' {
  import type { ChapterMeta, QuestionMeta } from './content'
  export const chapterIndex: ChapterMeta[]
  export const questionIndex: QuestionMeta[]
}
