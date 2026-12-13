import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowUpDown, Check, ChevronDown, Ellipsis, FolderCog, Plus, Settings, Shield, ShieldCheck, X } from 'lucide-react'
import {
  GlassDropdownMenu, GlassDropdownMenuTrigger, GlassDropdownMenuContent, GlassDropdownMenuItem,
} from '@/components/liquid-glass/glass-dropdown-menu'
import { GlassButton } from '@/components/liquid-glass'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
import type { Site } from '../catalog'
import { useCatalog } from './data'
import { usePersonal } from './personal'
import { DirectoryTools } from './DirectoryTools'
import { WebsiteCard } from './WebsiteCard'
import { Search } from './Search'
import { ThemeButton } from './ThemeButton'
import { Editor } from './Panels'
import { CategorySymbol } from './CategoryIcons'
import { Administration } from './Administration'
import { Categories } from './Categories'
import { SortList } from './SortList'
import '@fontsource-variable/inter/index.css'
import './index.css'

const adminViewKey = 'navhub-admin-view'

// Only frost the full bar once content starts passing under it.
function Header({ children }: { children: ReactNode }) {
  const header = useRef<HTMLElement>(null)
  useEffect(() => {
    const update = () => header.current?.toggleAttribute('data-scrolled', window.scrollY > 12)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])
  return <header ref={header} className="top-header">
    <div className="page-width topbar">{children}</div>
  </header>
}

function App() {
  const [group, setGroup] = useState(0)
  const [order, setOrder] = useState<Site[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [editor, setEditor] = useState<{ open: boolean, site?: Site, removing?: boolean, seed?: string, categoryId: number, key: number }>({ open: false, categoryId: 0, key: 0 })
  const [manager, setManager] = useState({ open: false, key: 0 })
  const [admin, setAdmin] = useState({ open: false, key: 0 })
  const { data, save, offline, reload } = useCatalog(!!order || editor.open || manager.open || admin.open)
  const { categories, sites } = data
  const [adminView, setAdminView] = useState(() => {
    try { return localStorage.getItem(adminViewKey) === 'true' }
    catch { return false }
  })
  const isAdmin = data.isAdmin && adminView
  const ownedSiteIds = new Set(data.ownedSiteIds)
  function toggleAdminView() {
    const next = !adminView
    setAdminView(next)
    toast(next ? '进入管理员模式' : '退出管理员模式')
    try { localStorage.setItem(adminViewKey, String(next)) }
    catch { /* Storage unavailable: keep the setting for this page. */ }
  }
  const personal = usePersonal(sites)
  useEffect(() => {
    if (isAdmin) return
    setOrder(null)
    setAdmin(prev => prev.open ? { ...prev, open: false } : prev)
    setManager(prev => prev.open ? { ...prev, open: false } : prev)
    setEditor(prev => prev.site && prev.open && (prev.removing || !data.ownedSiteIds?.includes(prev.site.id))
      ? { ...prev, open: false } : prev)
  }, [isAdmin, data.ownedSiteIds])
  const active = categories.some(c => c.id === group) ? group : 0
  const selected = categories.filter(c => !active || c.id === active)
  const sections = selected.map(category => ({
    ...category, items: (order || sites).filter(site => site.categoryId === category.id),
  }))
  if (!active && !order && personal.favorites.length) {
    sections.unshift({ id: 0, name: '我的收藏', icon: 'star', items: personal.favorites })
  }

  function edit(site?: Site, id?: number, removing = false, seed = '') {
    setEditor({ key: editor.key + 1, open: true, site, removing, seed, categoryId: id || active || categories[0]?.id })
  }
  const manage = () => setManager({ key: manager.key + 1, open: true })
  const settings = () => setAdmin({ key: admin.key + 1, open: true })
  const sort = isAdmin && !order && sites.length ? () => setOrder(sites) : undefined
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

  return <div className="shell min-h-dvh" data-view={personal.compact ? 'compact' : 'standard'} data-sorting={!!order}>
    <div className="glass-texture" aria-hidden="true"/>
    <Header>
      <div className="brand flex items-center gap-3 whitespace-nowrap">
        <img src="/compass.svg" width="40" height="40" alt=""/>
        <span className="wordmark">NavHub</span>
        <span className="department">部门导航</span>
      </div>
      <Search data={data} recent={personal.recent} clear={personal.clearHistory} visit={personal.visit}
        add={data.revision && !order ? query => edit(undefined, undefined, false, query) : undefined}/>
      <div className="actions">
        {isAdmin && <>
          <GlassButton size="lg" tint={0.54} className="tool icon-tool desktop-only" aria-label="管理员与备份"
            title="管理员与备份" disabled={!!order} onClick={settings} icon={<Settings/>}/>
          <GlassButton size="lg" material="tinted" className="tool manage-button desktop-only" disabled={!!order}
            onClick={manage} icon={<FolderCog/>} iconPosition="start">管理分类</GlassButton>
          <GlassDropdownMenu tempo="quick">
            <GlassDropdownMenuTrigger aria-label="更多管理操作" disabled={!!order} className="tool icon-tool mobile-only"><Ellipsis/></GlassDropdownMenuTrigger>
            <GlassDropdownMenuContent align="end" className="admin-menu">
              <GlassDropdownMenuItem value="categories" onSelect={manage}><FolderCog/>管理分类</GlassDropdownMenuItem>
              <GlassDropdownMenuItem value="sort" disabled={!sort} onSelect={sort}><ArrowUpDown/>调整排序</GlassDropdownMenuItem>
              <GlassDropdownMenuItem value="admins" onSelect={settings}><Settings/>管理员与备份</GlassDropdownMenuItem>
            </GlassDropdownMenuContent>
          </GlassDropdownMenu>
          <span aria-hidden className="action-divider desktop-only"/>
        </>}
        <ThemeButton/>
        {data.isAdmin && <GlassButton size="lg" tint={isAdmin ? 0.9 : 0.54}
          className="tool icon-tool admin-toggle" aria-label="管理员视角" aria-pressed={isAdmin}
          title={order ? '请先保存或取消排序' : isAdmin ? '退出管理员视角' : '进入管理员视角'}
          icon={isAdmin ? <ShieldCheck/> : <Shield/>} disabled={!!order}
          onClick={toggleAdminView}/>}
        <GlassButton size="lg" material="tinted" className="primary-action add-site" icon={<Plus/>} iconPosition="start"
          aria-label="添加网站" disabled={!data.revision || !!order} onClick={() => edit()}><span>添加网站</span></GlassButton>
      </div>
    </Header>
    <main className="page-width relative">
      <div className="directory-header">
        <h1 className="sr-only min-[850px]:not-sr-only">网站目录</h1>
        <DirectoryTools categories={categories} active={active} select={setGroup} sort={sort}
          compact={personal.compact} changeView={personal.changeView}/>
      </div>
      {order && <div className="sort-note sticky z-10 mt-6 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2 text-sm shadow-sm">
        <span>拖动或依次点按同一分类的两个手柄排序。</span>
        <div className="flex gap-2">
          <GlassButton icon={<X/>} iconPosition="start" disabled={busy} onClick={() => setOrder(null)}>取消</GlassButton>
          <GlassButton material="tinted" className="primary-action" icon={<Check/>} iconPosition="start" disabled={busy} onClick={commitOrder}>保存排序</GlassButton>
        </div>
      </div>}
      {offline && <div className="mt-5 flex items-center gap-3 text-sm text-red-700 dark:text-red-300" role="alert">
        目录连接失败 <button onClick={() => reload()} className="underline">重试</button>
      </div>}
      {!data.revision && !offline && <p className="py-10 text-sm text-[var(--muted)]">正在载入部门网站…</p>}
      <div className="collection">
        {sections.map(category => {
          const { items, id } = category
          const sectionId = String(id)
          const collapsed = !active && !order && personal.collapsed.includes(sectionId)
          function card(site: Site, grip?: ReactNode) {
            return <WebsiteCard site={site} category={id ? category.name : categories.find(c => c.id === site.categoryId)?.name || ''}
              edit={isAdmin || ownedSiteIds.has(site.id) ? () => edit(site) : undefined}
              remove={isAdmin ? () => edit(site, undefined, true) : undefined} grip={grip}
              favorite={personal.isFavorite(site.url)} toggle={personal.toggleFavorite} visit={personal.visit}/>
          }
          return <section key={category.id} aria-label={category.name} className="site-group" data-count={items.length}>
            <div className="group-title flex items-center gap-2.5">
              <h2 className="min-w-0">
                {!active && !order ? <button className="group-toggle" aria-expanded={!collapsed} onClick={() => personal.toggleSection(sectionId)}>
                  <span className="group-icon"><CategorySymbol icon={category.icon} size={18}/></span>
                  <span className="truncate" title={category.name}>{category.name}</span>
                  <span className="count">{items.length}</span>
                  <ChevronDown className="chevron" size={16}/>
                </button> : <span className="group-toggle">
                  <span className="group-icon"><CategorySymbol icon={category.icon} size={18}/></span>
                  <span className="truncate" title={category.name}>{category.name}</span>
                  <span className="count">{items.length}</span>
                </span>}
              </h2>
              {id === 0 && <span className="personal-note">仅此浏览器</span>}
            </div>
            {collapsed ? null : !items.length ? <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--tray)] p-6 text-center text-sm text-[var(--muted)]">
              此分类还没有网站{!order && <button className="ml-3 font-medium text-[var(--accent)]" onClick={() => edit(undefined, category.id)}>添加网站</button>}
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
    <Editor key={editor.key} open={editor.open} site={editor.site} removing={editor.removing} seed={editor.seed} categories={categories} categoryId={editor.categoryId}
      close={() => setEditor(previous => ({ ...previous, open: false }))} save={save} select={(id, url) => {
        if (active) setGroup(id)
        personal.expand(String(id))
        if (editor.site && editor.site.url !== url) personal.replaceUrl(editor.site.url, url)
      }}/>
    {isAdmin && <Administration key={admin.key} data={data} open={admin.open} save={save}
      close={() => setAdmin(previous => ({ ...previous, open: false }))} restored={() => setGroup(0)}/>}
    {isAdmin && <Categories key={manager.key} data={data} open={manager.open} save={save} close={() => setManager(previous => ({ ...previous, open: false }))}/>}
    <GlassToaster className="[--glass-tint:var(--panel)]" tint={0.9} side="bottom" align="center" title="通知" labels={{ less: '收起', clear: '清空' }}/>
  </div>
}

createRoot(document.getElementById('root')!).render(<App/>)
