import { useEffect, useMemo, useRef, useState } from 'react'
import { Command, History, LayoutGrid, Plus } from 'lucide-react'
import { GlassSearch } from '@/components/liquid-glass/glass-search'
import type { Catalog, Site } from '../catalog'
import { fieldOptics } from './fieldStyles'
import { SiteIcon } from './SiteIcon'

const isMac = /Mac|iPhone|iPad/.test(navigator.platform)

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
  return <div ref={container} className="search-box relative w-full max-w-[460px]">
    <GlassSearch label="搜索部门网站" placeholder="搜索网站、网址或标签" optics={fieldOptics} tempo="quick"
      className="w-full! [--glass-tint:#eef3fb] dark:[--glass-tint:#222c40]"
      layers={layers} onQueryChange={setQuery} clearLabel="清空搜索" renderText={highlight}
      suggestions={recent.length > 0 && <div className="recent-heading">
        <History size={15}/>最近访问<button type="button" onClick={clear}>清空记录</button>
      </div>}
      empty={<div className="search-empty">目录中没有匹配的网站
        {add && <button type="button" onClick={() => add(query.trim())}><Plus size={16}/>添加网站</button>}
      </div>}
      blur={9} tint={query || recent.length ? 0.91 : 0.72} onAction={item => { visit(item.value); window.open(item.value, '_blank', 'noopener,noreferrer') }}/>
    {!query && <kbd className="key-hint pointer-events-none absolute inset-y-0 right-4 my-auto inline-flex h-6 items-center gap-0.5 rounded-md border border-slate-300/75 dark:border-white/20 px-1.5 font-sans text-xs font-medium text-[var(--secondary)]">
      {isMac ? <Command size={12}/> : 'Ctrl + '}K
    </kbd>}
  </div>
}
