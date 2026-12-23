import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from "react"
import { flushSync } from "react-dom"
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight } from "lucide-react"

const sizes = [10, 20, 50]
const preference = "taekflow:page-size"
let preferredSize = 10
try {
  const saved = Number(localStorage.getItem(preference))
  if (sizes.includes(saved)) preferredSize = saved
} catch { /* The in-memory preference still works. */ }

type Props = {
  count: number
  filters?: readonly unknown[]
  disabled?: boolean
  reveal?: { index: number }
  children: (start: number, end: number) => ReactNode
}

class ListBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    return this.state.failed ? <div role="alert" className="p-4 text-sm text-red-700">
      Could not display these records. <button type="button" className="underline"
        onClick={() => this.setState({ failed: false })}>Try again</button>
    </div> : this.props.children
  }
}

export function Paginated({ filters, ...props }: Props) {
  return <ListBoundary key={JSON.stringify(filters)}>
    <Suspense fallback={<p role="status" className="p-4 text-sm">Loading records…</p>}>
      <PageRange {...props} />
    </Suspense>
  </ListBoundary>
}

function PageRange({ count, children, disabled, reveal }: Props) {
  const top = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(preferredSize)
  const [page, setPage] = useState(1)
  const [printing, setPrinting] = useState(false)
  const pages = Math.max(1, Math.ceil(count / size))
  const current = Math.min(page, pages)
  const start = (current - 1) * size
  const end = Math.min(start + size, count)
  function goTo(target: number) {
    setPage(target)
    top.current?.scrollIntoView({ block: "start" })
  }
  useEffect(() => {
    if (reveal) goTo(Math.floor(reveal.index / size) + 1)
  }, [reveal])
  useEffect(() => { if (page > pages) setPage(pages) }, [page, pages])
  useEffect(() => {
    if (count <= 10) return
    const before = () => flushSync(() => setPrinting(true))
    const after = () => setPrinting(false)
    window.addEventListener("beforeprint", before)
    window.addEventListener("afterprint", after)
    return () => {
      window.removeEventListener("beforeprint", before)
      window.removeEventListener("afterprint", after)
    }
  }, [count])

  function control(label: string, target: number, Icon: typeof ChevronLeft) {
    return <button type="button" aria-label={label + " page"} title={label + " page"}
      disabled={target < 1 || target > pages || target === current}
      onClick={() => goTo(target)}
      className="grid size-9 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:cursor-default disabled:opacity-40">
      <Icon aria-hidden="true" className="size-4" />
    </button>
  }

  if (disabled || count <= 10) return children(0, count)
  return <div ref={top} className="min-w-0 scroll-mt-32 space-y-3">
    {printing ? children(0, count) : children(start, end)}
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm font-normal text-slate-700 print:hidden">
      <span role="status">{start + 1}–{end} of {count} records</span>
      <label className="flex items-center gap-2">Per page
        <select aria-label="Records per page" className="h-9 w-20 rounded-lg border border-slate-200 bg-white pl-2 text-sm"
          value={size} onChange={event => {
            preferredSize = Number(event.target.value)
            setSize(preferredSize)
            goTo(1)
            try { localStorage.setItem(preference, String(preferredSize)) } catch { /* Session only. */ }
          }}>
          {sizes.map(value => <option key={value}>{value}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-1">
        {control("First", 1, ChevronFirst)}
        {control("Previous", current - 1, ChevronLeft)}
        <span className="px-1 text-xs font-medium tabular-nums">Page {current} of {pages}</span>
        {control("Next", current + 1, ChevronRight)}
        {control("Last", pages, ChevronLast)}
      </div>
    </nav>
  </div>
}
