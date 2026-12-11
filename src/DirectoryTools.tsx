import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowUpDown, Check, ChevronDown, Grid2X2, LayoutGrid, Rows2 } from 'lucide-react'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/react/menu'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { CategorySymbol } from './CategoryIcons'
import type { Category } from '../catalog'

type Props = {
  categories: Category[], active: number, select: (id: number) => void,
  view?: string, changeView: (compact: boolean) => void, sort?: () => void
}

export function DirectoryTools({ categories, active, select, view, changeView, sort }: Props) {
  const nav = useRef<HTMLElement>(null)
  const [overflow, setOverflow] = useState(false)
  const [small, setSmall] = useState(() => matchMedia('(max-width: 600px)').matches)
  const compact = view ? view === 'compact' : small
  const options = [
    { label: '全部', value: '0', icon: <LayoutGrid/> },
    ...categories.map(({ id, name, icon }) => ({ label: name, value: String(id), icon: <CategorySymbol icon={icon}/> })),
  ]

  useEffect(() => {
    const media = matchMedia('(max-width: 600px)')
    const sync = () => setSmall(media.matches)
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  useLayoutEffect(() => {
    const bar = nav.current!
    const observer = new ResizeObserver(() => {
      // Include the space of the overflow button to avoid a sticky breakpoint.
      const available = bar.parentElement!.clientWidth
      setOverflow(bar.firstElementChild!.scrollWidth > available + 1)
    })
    observer.observe(bar.parentElement!)
    observer.observe(bar.firstElementChild!)
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    const bar = nav.current!
    const selected = bar.querySelector<HTMLElement>('[aria-checked=true]')
    if (!selected || !overflow) return
    const item = selected.getBoundingClientRect()
    const bounds = bar.getBoundingClientRect()
    if (item.left < bounds.left || item.right > bounds.right) {
      bar.scrollLeft += item.left - bounds.left - (bounds.width - item.width) / 2
    }
  }, [active, overflow, categories])

  const label = compact ? '切换到标准视图' : '切换到紧凑视图'
  return <div className="directory-tools">
    <div className="category-space">
      <nav ref={nav} aria-label="分类" className="category-bar">
        <GlassTabs aria-label="网站分类" size="lg" value={String(active)} options={options} disableLens={overflow}
          className="category-tabs" highlightClassName="bg-[#315de4] dark:bg-[#405ee0] shadow-sm"
          onValueChange={value => select(Number(value))}/>
      </nav>
      {overflow && <Menu>
        <GlassButton asChild size="lg" tint={0.64} blur={5}>
          <MenuTrigger aria-label="展开全部分类" title="展开全部分类" className="tool icon-tool"><ChevronDown/></MenuTrigger>
        </GlassButton>
        <MenuContent className="popup-menu" align="end" sideOffset={6}>
          {options.map(option => <MenuItem key={option.value} value={option.value} onSelect={() => select(Number(option.value))}>
            {option.icon}<span className="truncate">{option.label}</span>
            {option.value === String(active) && <Check className="ml-auto text-[var(--accent)]"/>}
          </MenuItem>)}
        </MenuContent>
      </Menu>}
    </div>
    <GlassButton size="lg" tint={0.64} blur={5} className="tool icon-tool view-switch" aria-label={label} title={label}
      icon={compact ? <Rows2/> : <Grid2X2/>} onClick={() => changeView(!compact)}/>
    {sort && <GlassButton size="lg" tint={0.7} blur={6} className="tool sort-button desktop-only" onClick={sort}
      icon={<ArrowUpDown/>} iconPosition="start">调整排序</GlassButton>}
  </div>
}
