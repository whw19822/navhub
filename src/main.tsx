import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpRight, ArrowUpDown, Check, Command, Folders, Link2,
  FolderCog, LayoutGrid, Pencil, Plus, ShieldUser, X,
} from 'lucide-react'
import { GlassButton, GlassCard, GlassTabs } from '@/components/liquid-glass'
import { GlassSearch } from '@/components/liquid-glass/glass-search'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
import type { Catalog, Site } from '../catalog'
import { fieldOptics } from './fieldStyles'
import { logo, useCatalog } from './data'
import { ThemeButton } from './ThemeButton'
import { Flight } from './Flight'
import { Editor } from './Panels'
import { CategorySymbol } from './CategoryIcons'
import { Administration } from './Administration'
import { Categories } from './Categories'
import { SortList } from './SortList'
import '@fontsource-variable/inter/index.css'
import './index.css'

const isMac = /Mac|iPhone|iPad/.test(navigator.platform)
const primary = 'bg-[#315dee] dark:bg-[#496afb] text-white'
const cardOptics = { borderAlpha: 0.1, borderColor: '#788fb7', dark: { borderAlpha: 0.12, borderColor: '#bccbf2' } }

function SiteIcon({ site }: { site: Site }) {
  const src = site.icon || logo(site.url)
  return src ? <img alt="" className="size-full object-contain" src={src} draggable={false}/> :
    <span aria-hidden className="flex size-full items-center justify-center rounded-lg bg-blue-600 font-semibold text-white">{Array.from(site.name)[0]?.toUpperCase()}</span>
}

function Search({ data }: { data: Catalog }) {
  const container = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  useEffect(() => {
    function focus(event: KeyboardEvent) {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !document.querySelector('[role="dialog"],dialog[open]')) {
        event.preventDefault()
        container.current?.querySelector('input')?.focus()
      }
    }
    window.addEventListener('keydown', focus)
    return () => window.removeEventListener('keydown', focus)
  }, [])
  const layers = useMemo(() => [{
    value: 'sites', label: '部门网站', icon: <LayoutGrid/>,
    items: data.sites.map(site => ({
      label: site.name, value: site.url, description: new URL(site.url).host,
      keywords: [data.categories.find(c => c.id === site.categoryId)?.name || '', site.url, ...site.tags],
      icon: <span className="grid size-7 place-items-center rounded-lg bg-white p-1"><SiteIcon site={site}/></span>,
    })),
  }], [data])
  return <div ref={container} className="search-box relative w-full max-w-[460px]">
    <GlassSearch label="搜索部门网站" placeholder="搜索网站、网址或标签" optics={fieldOptics} className="w-full! [--glass-tint:#eef2f9] dark:[--glass-tint:#222c40] [&>div]:shadow-none!"
      layers={layers} onQueryChange={setQuery} empty="目录中没有匹配的网站" blur={12} tint={query ? 0.98 : 0.88}
      onAction={item => { window.open(item.value, '_blank', 'noopener,noreferrer') }}/>
    {!query && <kbd className="key-hint pointer-events-none absolute inset-y-0 right-4 my-auto inline-flex h-6 items-center gap-0.5 rounded-md border border-slate-300/75 dark:border-white/20 px-1.5 font-sans text-xs font-medium text-slate-500 dark:text-slate-300">
      {isMac ? <Command size={12}/> : 'Ctrl + '}K
    </kbd>}
  </div>
}

function WebsiteCard({ site, category, edit, grip }: {
  site: Site, category: string, edit?: () => void, grip?: ReactNode
}) {
  const address = site.url.replace(/^https?:\/\//, '').replace(/\/$/, '')
  const labels = site.tags.length ? site.tags : [category]
  const content = <>
    <div className="flex min-w-0 items-center gap-3">
      <span className="brand-icon" aria-hidden="true"><SiteIcon site={site}/></span>
      <div className="min-w-0">
        <h3 className="truncate text-[16px] leading-6 font-semibold tracking-[-.02em]">{site.name}</h3>
        <p className="mt-0.5 truncate text-[13px] leading-[18px] text-[var(--muted)]" title={site.url}>{address}</p>
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-1.5 pr-7">
      {labels.map(tag => <span key={tag} className="tag max-w-full truncate" title={tag}>{tag}</span>)}
    </div>
  </>
  return <GlassCard blur={11} tint={0.85} optics={cardOptics} className="site-card group relative h-full rounded-[20px] [--glass-tint:#fff] dark:[--glass-tint:#1e273a] [&>span[aria-hidden]]:shadow-none!">
    {grip ? <div className="card-link">{content}</div> :
      <a href={site.url} title={site.name + ' · ' + site.url} target="_blank" rel="noopener noreferrer"
        className="card-link" onContextMenu={edit ? event => { event.preventDefault(); edit() } : undefined}>
        {content}
        <ArrowUpRight size={16} className={edit ? 'visit-icon absolute group-hover:opacity-0 group-focus-within:opacity-0' : 'visit-icon absolute'}/>
      </a>}
    {(grip || edit) && <div className="card-action absolute">
      {grip || <button aria-label={'编辑' + site.name} title="编辑网站" onClick={edit}
        className="row-action edit opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
        <Pencil size={15}/>
      </button>}
    </div>}
  </GlassCard>
}

function App() {
  const [group, setGroup] = useState(0)
  const [order, setOrder] = useState<Site[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [editor, setEditor] = useState<{ open: boolean, site?: Site, categoryId: number, key: number }>({ open: false, categoryId: 0, key: 0 })
  const [manager, setManager] = useState({ open: false, key: 0 })
  const [admin, setAdmin] = useState({ open: false, key: 0 })
  const { data, save, offline, reload } = useCatalog(!!order || editor.open || manager.open || admin.open)
  const { categories, sites, isAdmin } = data
  useEffect(() => {
    if (isAdmin) return
    setOrder(null)
    setAdmin(prev => prev.open ? { ...prev, open: false } : prev)
    setManager(prev => prev.open ? { ...prev, open: false } : prev)
    setEditor(prev => prev.site && prev.open ? { ...prev, open: false } : prev)
  }, [isAdmin])
  const active = categories.some(c => c.id === group) ? group : 0
  const selected = categories.filter(c => !active || c.id === active)
  const options = [
    { label: '全部', value: '0', icon: <LayoutGrid/> },
    ...categories.map(({ id, name, icon }) => ({ label: name, value: String(id), icon: <CategorySymbol icon={icon}/> })),
  ]

  function edit(site?: Site, id?: number) {
    setEditor({ key: editor.key + 1, open: true, site, categoryId: id || active || categories[0]?.id })
  }
  async function commitOrder() {
    if (!order || busy) return
    setBusy(true)
    try {
      await save('sites/order', 'PUT', { order: order.map(s => s.id) })
      setOrder(null)
      toast.success('网站排序已保存')
    } catch (e) { toast.error(e instanceof Error ? e.message : '排序保存失败') }
    finally { setBusy(false) }
  }

  return <div className="shell min-h-dvh">
    <header className="relative z-20">
      <div className="page-width topbar">
        <div className="brand flex items-center gap-2.5 whitespace-nowrap">
          <img src="/compass.svg" className="size-9" alt=""/>
          <span className="text-[23px] font-[740] tracking-[-.055em]">NavHub</span>
          <span className="department">部门导航</span>
        </div>
        <Search data={data}/>
        <div className="actions flex items-center justify-end gap-2">
          <ThemeButton/>
          {isAdmin && <GlassButton size="lg" material="tinted" className="w-12 !px-0 bg-[#edf2fb] text-slate-700 dark:bg-[#27324a] dark:text-slate-100"
            icon={<ShieldUser/>} aria-label="管理员与备份" title="管理员与备份" disabled={!!order}
            onClick={() => setAdmin({ key: admin.key + 1, open: true })}/>}
          <span aria-hidden className="action-divider"/>
          {isAdmin && <GlassButton size="lg" material="tinted" className="manage-button bg-[#edf2fb] text-slate-800 dark:bg-[#27324a] dark:text-slate-100"
            aria-label="管理分类" title="管理分类" icon={<FolderCog/>} iconPosition="start"
            disabled={!data.revision || !!order} onClick={() => setManager({ key: manager.key + 1, open: true })}><span className="manage-copy">管理分类</span></GlassButton>}
          <GlassButton size="lg" material="tinted" className={primary} icon={<Plus/>} iconPosition="start"
            disabled={!data.revision || !!order} onClick={() => edit()}>添加网站</GlassButton>
        </div>
      </div>
    </header>
    <main className="page-width relative">
      <div className="heading">
        <Flight/>
        <div className="relative">
          <h1>网站目录</h1>
          <p className="directory-meta">
            <span><Folders size={16}/>{categories.length} 个分类</span>
            <span><Link2 size={16}/>{sites.length} 个网站</span>
          </p>
        </div>
      </div>
      <div className="directory-tools flex min-w-0 items-center justify-between gap-4">
        <nav aria-label="分类" className="category-bar flex min-w-0 overflow-x-auto overflow-y-hidden rounded-full">
          <GlassTabs aria-label="网站分类" size="lg" value={String(active)} options={options}
            className="bg-white/75! dark:bg-[#1e293f]/90! ring-1 ring-inset ring-white/90 dark:ring-white/10 [&_button]:text-slate-600! dark:[&_button]:text-slate-300! [&_button:hover]:text-blue-700! dark:[&_button:hover]:text-blue-200! [&_button[aria-checked=true]]:text-white! dark:[&_button[aria-checked=true]]:text-white!"
            highlightClassName="bg-[#3562e8] dark:bg-[#496afb] shadow-sm" onValueChange={value => setGroup(Number(value))}/>
        </nav>
        {isAdmin && !order && <GlassButton size="lg" icon={<ArrowUpDown/>} iconPosition="start" tint={0.86} disabled={!sites.length}
          className="sort-button shrink-0 [--glass-tint:#ffffff] dark:[--glass-tint:#253149]" title="调整排序" aria-label="调整排序"
          onClick={() => setOrder(sites)}><span className="sort-copy">调整排序</span></GlassButton>}
      </div>
      {order && <div className="sort-note sticky top-3 z-10 mt-6 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm text-blue-900 dark:bg-[#1d2e4d] dark:border-blue-400/30 dark:text-blue-100 shadow-sm">
        <span>拖动卡片右下角的手柄，调整同一分类内的顺序。</span>
        <div className="flex gap-2">
          <GlassButton icon={<X/>} iconPosition="start" disabled={busy} onClick={() => setOrder(null)}>取消</GlassButton>
          <GlassButton material="tinted" className={primary} icon={<Check/>} iconPosition="start" disabled={busy} onClick={commitOrder}>保存排序</GlassButton>
        </div>
      </div>}
      {offline && <div className="mt-5 flex items-center gap-3 text-sm text-red-700 dark:text-red-300" role="alert">
        目录连接失败 <button onClick={() => reload()} className="underline">重试</button>
      </div>}
      {!data.revision && !offline && <p className="py-10 text-sm text-slate-500 dark:text-slate-300">正在载入部门网站…</p>}
      <div className="collection">
        {selected.map(category => {
          const items = (order || sites).filter(site => site.categoryId === category.id)
          function card(site: Site, grip?: ReactNode) {
            return <WebsiteCard site={site} category={category.name} edit={isAdmin ? () => edit(site) : undefined} grip={grip}/>
          }
          return <section key={category.id} aria-label={category.name} className="site-group" data-color={(category.id - 1) % 5}>
            <div className="group-title flex items-center gap-2.5">
              <span className="group-icon shrink-0"><CategorySymbol icon={category.icon} size={19}/></span>
              <h2 className="min-w-0 truncate" title={category.name}>{category.name}</h2>
              <span className="count">{items.length}</span>
              {!order && <button aria-label={'添加网站到' + category.name} title={'添加网站到' + category.name} className="add-to-group" onClick={() => edit(undefined, category.id)}><Plus size={15}/>添加</button>}
            </div>
            {!items.length ? <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50 p-6 text-center text-sm text-[var(--muted)]">
              此分类还没有网站{!order && <button className="ml-3 font-medium text-blue-700 dark:text-blue-300" onClick={() => edit(undefined, category.id)}>添加网站</button>}
            </div> : order ?
              <SortList items={items} className="sites grid" change={next => {
                let index = 0
                setOrder(order.map(site => site.categoryId === category.id ? next[index++] : site))
              }}>{card}</SortList> :
              <ul className="sites grid">{items.map(site => <li key={site.id} className="min-w-0">{card(site)}</li>)}</ul>}
          </section>
        })}
      </div>
      {data.ip && <p className="mt-12 text-center text-xs text-[var(--muted)] break-all">
        {isAdmin ? '管理员' : '普通成员'} · 当前 IP {data.ip}
      </p>}
    </main>
    <Editor key={editor.key} open={editor.open} site={editor.site} categories={categories} categoryId={editor.categoryId}
      close={() => setEditor(previous => ({ ...previous, open: false }))} save={save} select={id => { if (active) setGroup(id) }}/>
    {isAdmin && <Administration key={admin.key} data={data} open={admin.open} save={save}
      close={() => setAdmin(previous => ({ ...previous, open: false }))} restored={() => setGroup(0)}/>}
    {isAdmin && <Categories key={manager.key} data={data} open={manager.open} save={save} close={() => setManager(previous => ({ ...previous, open: false }))}/>}
    <GlassToaster className="[--glass-tint:#f7f9ff] dark:[--glass-tint:#1e293b]" tint={0.95} side="bottom" align="center" title="通知" labels={{ less: '收起', clear: '清空' }}/>
  </div>
}

createRoot(document.getElementById('root')!).render(<App/>)
