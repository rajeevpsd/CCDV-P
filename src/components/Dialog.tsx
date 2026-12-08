import { useEffect, useRef, type ReactNode } from 'react'

/** Accessible modal built on the native <dialog> element (focus trap and Esc handling included). */
export default function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="dialog-title"
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-navy-950/60 dark:border-navy-700 dark:bg-navy-900 dark:text-slate-100"
    >
      {open && (
        <div className="max-h-[85vh] overflow-y-auto p-6">
          <h2 id="dialog-title" className="text-lg font-semibold">{title}</h2>
          <div className="mt-3 text-sm text-slate-600 dark:text-slate-300">{children}</div>
        </div>
      )}
    </dialog>
  )
}
