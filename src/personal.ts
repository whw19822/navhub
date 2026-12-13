import { useEffect, useState } from 'react'
import type { Site } from '../catalog'

function readList(key: string): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(list) ? [...new Set(list.filter(value => typeof value === 'string'))] : []
  } catch { return [] }
}

// URLs survive a restore even if SQLite assigns the same id to a different site.
function useList(key: string) {
  const [values, setValues] = useState(() => readList(key))
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (!e.key || e.key === key) setValues(readList(key))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [key])
  function update(next: string[]) {
    setValues(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* session only */ }
  }
  return [values, update] as const
}

export function usePersonal(sites: Site[]) {
  const [pins, setPins] = useList('navhub-favorites')
  const [history, setHistory] = useList('navhub-recent')
  const [collapsed, setCollapsed] = useList('navhub-collapsed')
  const [view, setView] = useList('navhub-view')
  const [small, setSmall] = useState(() => matchMedia('(max-width: 600px)').matches)
  useEffect(() => {
    const media = matchMedia('(max-width: 600px)')
    const sync = () => setSmall(media.matches)
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  const byUrl = new Map(sites.map(site => [site.url, site]))
  const resolve = (urls: string[]) => urls.flatMap(url => byUrl.get(url) ?? [])
  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter(entry => entry !== value) : [value, ...list]
  return {
    favorites: resolve(pins),
    recent: resolve(history),
    isFavorite: (url: string) => pins.includes(url),
    toggleFavorite: (url: string) => setPins(toggle(pins, url)),
    visit: (url: string) => setHistory([url, ...history.filter(item => item !== url)].slice(0, 10)),
    clearHistory: () => setHistory([]),
    replaceUrl: (old: string, url: string) => {
      if (pins.includes(old)) setPins(pins.map(item => item === old ? url : item))
      if (history.includes(old)) setHistory(history.map(item => item === old ? url : item))
    },
    collapsed,
    toggleSection: (id: string) => setCollapsed(toggle(collapsed, id)),
    expand: (id: string) => setCollapsed(collapsed.filter(item => item !== id)),
    compact: view[0] ? view[0] === 'compact' : small,
    changeView: (compact: boolean) => setView([compact ? 'compact' : 'standard']),
  }
}
