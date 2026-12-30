import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

export type ThemeMode = 'dark' | 'light'

export interface ThemeOrigin {
  x: number
  y: number
}

const STORAGE_KEY = 'contour-theme'

function readInitialTheme(): ThemeMode {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.dataset.theme
    if (attr === 'light' || attr === 'dark') {
      return attr
    }
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') {
      return saved
    }
  } catch {
    return 'dark'
  }
  return 'dark'
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(STORAGE_KEY, theme)
    } catch {
      return
    }
  }, [theme])

  const toggleTheme = (origin?: ThemeOrigin) => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark'
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const doc = document as Document & {
      startViewTransition?: (callback: () => void) => {
        ready: Promise<void>
      }
    }

    if (!doc.startViewTransition || !origin || reduceMotion) {
      setTheme(next)
      return
    }

    const endRadius = Math.hypot(
      Math.max(origin.x, window.innerWidth - origin.x),
      Math.max(origin.y, window.innerHeight - origin.y),
    )

    const transition = doc.startViewTransition(() => {
      document.documentElement.dataset.theme = next
      flushSync(() => setTheme(next))
    })

    transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${origin.x}px ${origin.y}px)`,
            `circle(${endRadius}px at ${origin.x}px ${origin.y}px)`,
          ],
        },
        {
          duration: 420,
          easing: 'ease-out',
          pseudoElement: '::view-transition-new(root)',
        },
      )
    })
  }

  return { theme, setTheme, toggleTheme }
}
