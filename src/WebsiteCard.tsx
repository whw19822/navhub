import type { ReactNode } from 'react'
import { ArrowUpRight, Copy, Ellipsis, Pencil, Star, Trash2 } from 'lucide-react'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/react/menu'
import { GlassCard } from '@/components/liquid-glass'
import { toast } from '@/components/liquid-glass/glass-toast'
import type { Site } from '../catalog'
import { SiteIcon } from './SiteIcon'

const cardOptics = {
  bendMode: 'bezel' as const, bendDepth: 0.26, refraction: 1.85, dispersion: 0.24,
  frostEdge: 0.36, saturation: 1.6, light: 0.48, rimShine: 0.82,
  inner: 0.44, reflection: 0.52, caustic: 0.32, mirror: 0.55, cursorLight: true,
  borderColor: '#ffffff', borderAlpha: 0.56, outlineColor: '#6684bb', outlineAlpha: 0.18, outlineWidth: 0.8,
  shadow: 0.6, shadowSoftness: 1.55, shadowOffset: 1.05,
  dark: { tint: 0.7, borderColor: '#ccdeff', borderAlpha: 0.2, outlineAlpha: 0.1 },
}

async function copyLink(url: string) {
  try {
    if (navigator.clipboard) await navigator.clipboard.writeText(url)
    else {
      // Department servers may use plain HTTP, where Clipboard API is unavailable.
      const field = document.createElement('textarea')
      field.value = url
      field.style.position = 'fixed'
      document.body.append(field)
      field.select()
      try {
        if (!document.execCommand('copy')) throw new Error()
      } finally { field.remove() }
    }
    toast.success('已复制链接')
  } catch { window.prompt('请手动复制链接', url) }
}

type Props = {
  site: Site, category: string, grip?: ReactNode, favorite: boolean,
  visit: (url: string) => void, toggle: (url: string) => void,
  edit?: (remove: boolean) => void,
}

export function WebsiteCard({ site, category, edit, grip, favorite, visit, toggle }: Props) {
  const labels = site.tags.length ? site.tags : [category]
  const content = <>
    <div className="site-identity">
      <span className="brand-icon" aria-hidden="true"><SiteIcon site={site}/></span>
      <div className="min-w-0">
        <h3 className="truncate">{site.name}</h3>
        <p className="domain truncate" title={site.url}>{new URL(site.url).host.replace(/^www\./, '')}</p>
      </div>
      {!grip && <ArrowUpRight size={15} className="visit-icon"/>}
    </div>
    <div className="tags">
      {favorite && <Star className="favorite-star" size={15} fill="currentColor" aria-label="已收藏"/>}
      {labels.slice(0, 2).map(tag => <span key={tag} className="tag truncate" title={tag}>{tag}</span>)}
      {labels.length > 2 && <span className="tag extra" title={labels.slice(2).join('、')}>+{labels.length - 2}</span>}
    </div>
  </>
  return <GlassCard blur={7} tint={0.67} optics={cardOptics} className="site-card relative h-full rounded-[17px] [--glass-tint:#fff] dark:[--glass-tint:#1e273a] [&>span[aria-hidden]]:shadow-none!">
    {grip ? <div className="card-link">{content}</div> :
      <a href={site.url} title={site.name + ' · ' + site.url} target="_blank" rel="noopener noreferrer"
        className="card-link" onClick={() => visit(site.url)} onAuxClick={e => { if (e.button === 1) visit(site.url) }}>
        {content}
      </a>}
    <div className="card-action">
      {grip || <Menu>
        <MenuTrigger className="row-action" aria-label={site.name + ' 更多操作'} title="更多操作"><Ellipsis size={19}/></MenuTrigger>
        <MenuContent align="end" sideOffset={4} className="popup-menu">
          <MenuItem value="favorite" onSelect={() => toggle(site.url)}><Star fill={favorite ? 'currentColor' : 'none'}/>{favorite ? '取消收藏' : '加入收藏'}</MenuItem>
          <MenuItem value="copy" onSelect={() => { void copyLink(site.url) }}><Copy/>复制链接</MenuItem>
          {edit && <MenuItem value="edit" onSelect={() => edit(false)}><Pencil/>编辑网站</MenuItem>}
          {edit && <MenuItem value="remove" destructive onSelect={() => edit(true)}><Trash2/>移除网站</MenuItem>}
        </MenuContent>
      </Menu>}
    </div>
  </GlassCard>
}
