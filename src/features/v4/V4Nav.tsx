import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

export type V4Tab = 'home' | 'tempat' | 'tiket' | 'akun'

interface V4NavProps {
  activeTab: V4Tab
  onChange: (tab: V4Tab) => void
}

interface NavIndicator {
  x: number
  y: number
  width: number
  height: number
}

function HomeIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden="true">
      <path
        d="M2.5 7.2 8 2.8l5.5 4.4V13a1 1 0 0 1-1 1H9.2V9.6H6.8V14H3.5a1 1 0 0 1-1-1V7.2Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function TempatIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden="true">
      <path
        d="M3 6.2 8 3.2l5 3v6.3a.8.8 0 0 1-.8.8H3.8a.8.8 0 0 1-.8-.8V6.2Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M6.2 13.3V8.6h3.6v4.7" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

function TiketIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden="true">
      <path
        d="M2.6 5.2A1.4 1.4 0 0 1 4 3.8h8a1.4 1.4 0 0 1 1.4 1.4v1.1a1.3 1.3 0 0 0 0 2.4v1.1A1.4 1.4 0 0 1 12 12.2H4A1.4 1.4 0 0 1 2.6 10.8V9.7a1.3 1.3 0 0 0 0-2.4V5.2Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M8 4.4v7.2" stroke="currentColor" strokeWidth="1.5" strokeDasharray="1.4 1.6" />
    </svg>
  )
}

function AkunIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden="true">
      <circle cx="8" cy="5.4" r="2.2" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M3.4 13.1c.6-2.3 2.3-3.5 4.6-3.5s4 1.2 4.6 3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

const TABS = [
  { id: 'home', label: 'Beranda', icon: HomeIcon },
  { id: 'tempat', label: 'Tempat', icon: TempatIcon },
  { id: 'tiket', label: 'Tiket', icon: TiketIcon },
  { id: 'akun', label: 'Akun', icon: AkunIcon },
] as const

const EMPTY_INDICATOR: NavIndicator = { x: 0, y: 0, width: 0, height: 0 }

export function V4Nav({ activeTab, onChange }: V4NavProps) {
  const barRef = useRef<HTMLDivElement>(null)
  const buttonRefs = useRef<Partial<Record<V4Tab, HTMLButtonElement | null>>>({})
  const activeTabRef = useRef(activeTab)
  const [indicator, setIndicator] = useState<NavIndicator>(EMPTY_INDICATOR)
  const [motionReady, setMotionReady] = useState(false)

  const updateIndicator = useCallback(() => {
    const bar = barRef.current
    const button = buttonRefs.current[activeTabRef.current]
    if (!bar || !button) return
    const barBox = bar.getBoundingClientRect()
    const buttonBox = button.getBoundingClientRect()
    setIndicator({
      x: buttonBox.left - barBox.left,
      y: buttonBox.top - barBox.top,
      width: buttonBox.width,
      height: buttonBox.height,
    })
  }, [])

  useLayoutEffect(() => {
    activeTabRef.current = activeTab
    updateIndicator()
  }, [activeTab, updateIndicator])

  useEffect(() => {
    const bar = barRef.current
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateIndicator)
    if (bar) observer?.observe(bar)
    window.addEventListener('resize', updateIndicator)
    const frame = window.requestAnimationFrame(() => setMotionReady(true))

    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', updateIndicator)
      window.cancelAnimationFrame(frame)
    }
  }, [updateIndicator])

  return (
    <nav
      aria-label="Navigasi utama pelanggan"
      className="pointer-events-none sticky bottom-0 z-20 px-5 pb-4"
    >
      <div
        ref={barRef}
        className="pointer-events-auto relative mx-auto flex max-w-md items-center justify-between rounded-[1.6rem] bg-[#123524] px-2 py-1.5 shadow-[0_10px_30px_rgba(18,53,36,0.28)]"
      >
        <span
          aria-hidden="true"
          data-testid="v4-nav-indicator"
          className={cn('v4-nav-indicator', motionReady && 'v4-nav-indicator-ready')}
          style={{
            width: indicator.width,
            height: indicator.height,
            transform: `translate(${indicator.x}px, ${indicator.y}px)`,
          }}
        />
        {TABS.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              ref={(node) => {
                buttonRefs.current[tab.id] = node
              }}
              type="button"
              onClick={() => onChange(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'relative z-10 flex min-h-12 min-w-16 flex-col items-center justify-center gap-1 rounded-2xl border border-transparent px-3 py-1.5 text-[11px] font-semibold transition-[color,transform] duration-200',
                isActive ? 'text-white' : 'text-[#C5D9CC]',
              )}
            >
              <Icon />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
