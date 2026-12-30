import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

export type ThemeMode = 'dark' | 'light'

export interface ThemeOrigin {
  x: number
  y: number
}

const STORAGE_KEY = 'hill-climbing-theme'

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
        finished: Promise<void>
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
    const endDiameter = endRadius * 4.8
    const startX = origin.x
    const startY = origin.y
    const endX = origin.x - endDiameter / 2
    const endY = origin.y - endDiameter / 2

    document.documentElement.classList.add('theme-switching')

    const transition = doc.startViewTransition(() => {
      document.documentElement.dataset.theme = next
      flushSync(() => setTheme(next))
    })

    transition.ready.then(() => {
      document.documentElement.animate(
        {
          maskSize: ['0px 0px', `${endDiameter}px ${endDiameter}px`],
          maskPosition: [`${startX}px ${startY}px`, `${endX}px ${endY}px`],
          webkitMaskSize: ['0px 0px', `${endDiameter}px ${endDiameter}px`],
          webkitMaskPosition: [`${startX}px ${startY}px`, `${endX}px ${endY}px`],
        } as Keyframe[] | PropertyIndexedKeyframes,
        {
          duration: 1600,
          easing: 'cubic-bezier(0.32, 0.72, 0.2, 1)',
          fill: 'forwards',
          pseudoElement: '::view-transition-new(root)',
        },
      )
    })

    transition.finished.finally(() => {
      document.documentElement.classList.remove('theme-switching')
    })
  }

  return { theme, setTheme, toggleTheme }
}
