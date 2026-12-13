import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Command, History, LayoutGrid, Plus } from 'lucide-react'
import { GlassSearch } from '@/components/liquid-glass/glass-search'
import type { Catalog, Site } from '../catalog'
import { SiteIcon } from './SiteIcon'

const isMac = /Mac|iPhone|iPad/.test(navigator.platform)

// Unlike a form input, the floating search field has a polished rim and casts its own shadow.
const searchOptics = {
  refraction: 1.55, dispersion: 0.07, saturation: 1.05, frostEdge: 0.22,
  rim: 1.18, inner: 0.94, mirror: 0.82, reflection: 0.95, caustic: 0.78,
  borderColor: '#fff', borderWidth: 0.85, borderAlpha: 0.62,
  outlineColor: '#172226', outlineAlpha: 0.18, outlineWidth: 0.8,
  shadow: 0.96, shadowSoftness: 1.32, shadowOffset: 1.04,
  dark: { borderAlpha: 0.28, outlineAlpha: 0.3 },
}

function highlight(text: string, query: string) {
  const term = query.trim()
  if (!term) return text
  const pieces = text.split(new RegExp('(' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'))
  return pieces.map((part, i) => i % 2 ? <mark key={i}>{part}</mark> : part)
}

type Props = {
  data: Catalog, recent: Site[], visit: (url: string) => void,
  clear: () => void, add?: (query: string) => void
}

export function Search({ data, recent, visit, clear, add }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  // GlassSearch mounts the suggestions header only while recent items are visible.
  const [showingRecent, setShowingRecent] = useState(false)
  const recentHeader = useCallback((element: HTMLDivElement | null) => setShowingRecent(!!element), [])
  const expanded = query !== '' || showingRecent
  useEffect(() => {
    function focus(event: KeyboardEvent) {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !document.querySelector('[role="dialog"],dialog[open]')) {
        event.preventDefault()
        const input = container.current?.querySelector('input')
        input?.focus()
        input?.select()
      }
    }
    window.addEventListener('keydown', focus)
    return () => window.removeEventListener('keydown', focus)
  }, [])
  const source = query ? data.sites : recent
  const layers = useMemo(() => {
    const categories = new Map(data.categories.map(c => [c.id, c.name]))
    return [{
      value: 'sites', label: '部门网站', icon: <LayoutGrid/>,
      items: source.map(site => {
        const category = categories.get(site.categoryId) || ''
        const term = query.trim().toLowerCase()
        const host = new URL(site.url).host
        const tag = site.tags.find(tag => tag.toLowerCase().includes(term))
        const description = term && tag ? host + ' · ' + tag :
          term && !host.includes(term) && site.url.toLowerCase().includes(term) ? site.url : host
        return {
          label: site.name, value: site.url, description, detail: category,
          keywords: [category, site.url, ...site.tags],
          icon: <span className="grid size-7 place-items-center rounded-lg bg-white p-1"><SiteIcon site={site}/></span>,
        }
      }),
    }]
  }, [data.categories, source, query])
  return <div ref={container} className="search-box relative w-full max-w-[540px]">
    <GlassSearch label="搜索部门网站" placeholder="搜索网站、网址或标签" optics={searchOptics} tempo="quick"
      className="w-full! [--glass-tint:var(--field)]"
      layers={layers} onQueryChange={setQuery} clearLabel="清空搜索" renderText={highlight}
      suggestions={recent.length > 0 && <div ref={recentHeader} className="recent-heading">
        <History size={15}/>最近访问<button type="button" onClick={clear}>清空记录</button>
      </div>}
      empty={<div className="search-empty">目录中没有匹配的网站
        {add && <button type="button" onClick={() => add(query.trim())}><Plus size={16}/>添加网站</button>}
      </div>}
      blur={expanded ? 15 : 3.5} tint={expanded ? 0.89 : 0.24}
      onAction={item => { visit(item.value); window.open(item.value, '_blank', 'noopener,noreferrer') }}/>
    {!expanded && <kbd className="key-hint pointer-events-none absolute inset-y-0 right-4 my-auto inline-flex h-6 items-center gap-0.5 rounded-md border border-[var(--line)] px-1.5 font-sans text-xs font-medium text-[var(--secondary)]">
      {isMac ? <Command size={12}/> : 'Ctrl + '}K
    </kbd>}
  </div>
}
