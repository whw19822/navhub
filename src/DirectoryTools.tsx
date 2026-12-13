import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowUpDown, Check, ChevronDown, Grid2X2, Grid3X3, LayoutGrid } from 'lucide-react'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/react/menu'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { CategorySymbol } from './CategoryIcons'
import type { Category } from '../catalog'

type Props = {
  categories: Category[], active: number, select: (id: number) => void,
  compact: boolean, changeView: (compact: boolean) => void, sort?: () => void
}

export function DirectoryTools({ categories, active, select, compact, changeView, sort }: Props) {
  const nav = useRef<HTMLElement>(null)
  const [overflow, setOverflow] = useState(false)
  const options = [
    { label: '全部', value: '0', icon: <LayoutGrid/> },
    ...categories.map(({ id, name, icon }) => ({ label: name, value: String(id), icon: <CategorySymbol icon={icon}/> })),
  ]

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
          className="category-tabs" highlightClassName="bg-[var(--primary)]"
          onValueChange={value => select(Number(value))}/>
      </nav>
      {overflow && <Menu>
        <GlassButton asChild size="lg" tint={0.64}>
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
    {sort && <GlassButton size="lg" tint={0.7} className="tool sort-button desktop-only" onClick={sort}
      icon={<ArrowUpDown/>} iconPosition="start">调整排序</GlassButton>}
    <GlassTabs aria-label="目录视图" size="lg" className="view-tabs" value={compact ? 'compact' : 'standard'}
      onValueChange={value => changeView(value === 'compact')}
      highlightClassName="bg-[var(--surface)] shadow-sm"
      options={[
        { value: 'standard', label: '', 'aria-label': '标准视图', icon: <span title="标准视图"><Grid2X2/></span> },
        { value: 'compact', label: '', 'aria-label': '紧凑视图', icon: <span title="紧凑视图"><Grid3X3/></span> },
      ]}/>
    <GlassButton size="lg" tint={0.54} className="tool icon-tool view-switch" aria-label={label} title={label}
      icon={compact ? <Grid2X2/> : <Grid3X3/>} onClick={() => changeView(!compact)}/>
  </div>
}
