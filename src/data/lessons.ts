import { useEffect, useState } from 'react'
import type { Chapter, DomainId } from '../types/content'

// One lazily loaded chunk per domain.
const loaders = import.meta.glob<{ chapters: Chapter[] }>('../../content/data/lessons/D*.json', { import: 'default' })
const cache = new Map<DomainId, Promise<Chapter[]>>()

export function loadDomainChapters(domainId: DomainId): Promise<Chapter[]> {
  let p = cache.get(domainId)
  if (!p) {
    const load = loaders[`../../content/data/lessons/${domainId}.json`]
    if (!load) return Promise.reject(new Error(`No lessons for ${domainId}`))
    p = load().then((f) => f.chapters.slice().sort((a, b) => a.order - b.order))
    cache.set(domainId, p)
  }
  return p
}

export type Loadable<T> = { status: 'loading' } | { status: 'ready'; value: T } | { status: 'error'; error: string }

export function useChapter(chapterId: string | undefined): Loadable<Chapter | undefined> {
  const [state, setState] = useState<Loadable<Chapter | undefined>>({ status: 'loading' })
  useEffect(() => {
    let live = true
    const domainId = chapterId?.split('-')[0] as DomainId | undefined
    if (!chapterId || !domainId) {
      setState({ status: 'ready', value: undefined })
      return
    }
    setState({ status: 'loading' })
    loadDomainChapters(domainId)
      .then((chs) => live && setState({ status: 'ready', value: chs.find((c) => c.id === chapterId) }))
      .catch(() => live && setState({ status: 'ready', value: undefined }))
    return () => {
      live = false
    }
  }, [chapterId])
  return state
}
