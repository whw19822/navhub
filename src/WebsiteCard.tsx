import type { ReactNode } from 'react'
import { ArrowUpRight, Pencil, Star, Trash2 } from 'lucide-react'
import { GlassCard } from '@/components/liquid-glass'
import type { Site } from '../catalog'
import { SiteIcon } from './SiteIcon'

const cardOptics = {
  bendMode: 'bezel' as const, bendDepth: 0.18, refraction: 1.08, dispersion: 0.08,
  frostEdge: 0.48, saturation: 1, light: 0.22, rim: 0.36, rimShine: 0.26,
  inner: 0.21, reflection: 0.38, caustic: 0.18, mirror: 0.3, cursorLight: false,
  borderColor: '#ffffff', borderAlpha: 0.52, borderWidth: 0.7,
  outlineColor: '#1f2b2f', outlineAlpha: 0.08, outlineWidth: 0.8,
  shadow: 0.4, shadowSoftness: 1.12, shadowOffset: 0.64,
  dark: { tint: 0.55, borderColor: '#ffffff', borderAlpha: 0.12, outlineAlpha: 0.08 },
}

type Props = {
  site: Site, category: string, grip?: ReactNode, favorite: boolean,
  visit: (url: string) => void, toggle: (url: string) => void,
  edit?: () => void, remove?: () => void,
}

export function WebsiteCard({ site, category, edit, remove, grip, favorite, visit, toggle }: Props) {
  const labels = site.tags.length ? site.tags : [category]
  const content = <>
    <div className="site-identity">
      <span className="brand-icon" aria-hidden="true"><SiteIcon site={site}/></span>
      <h3 className="truncate">{site.name}</h3>
      <p className="domain truncate" title={site.url}>{new URL(site.url).host.replace(/^www\./, '')}</p>
    </div>
    <div className="tags">
      {labels.slice(0, 2).map(tag => <span key={tag} className="tag truncate" title={tag}>{tag}</span>)}
      {labels.length > 2 && <span className="tag extra" title={labels.slice(2).join('、')}>+{labels.length - 2}</span>}
      {!edit && !grip && <ArrowUpRight className="open-site" size={17} aria-hidden="true"/>}
    </div>
  </>
  return <GlassCard blur={12} tint={0.6} optics={cardOptics} className="site-card relative h-full rounded-[20px] [--glass-tint:var(--card)] [&>span[aria-hidden]]:shadow-none!">
    {grip ? <div className="card-link">{content}</div> :
      <a href={site.url} title={site.name + ' · ' + site.url} target="_blank" rel="noopener noreferrer"
        className="card-link" onClick={() => visit(site.url)} onAuxClick={e => { if (e.button === 1) visit(site.url) }}>
        {content}
      </a>}
    {!grip && <button type="button" className="row-action favorite-star" aria-pressed={favorite}
      aria-label={'收藏 ' + site.name} title={favorite ? '取消收藏' : '加入收藏'} onClick={() => toggle(site.url)}>
      <Star size={17} aria-hidden="true" fill={favorite ? 'currentColor' : 'none'}/>
    </button>}
    {grip ? <div className="card-action">{grip}</div> : edit && (
      <div className="card-action site-management">
        <button type="button" className="row-action" aria-label={'编辑网站 ' + site.name} title="编辑网站" onClick={edit}>
          <Pencil size={16} aria-hidden="true"/>
        </button>
        {remove && <button type="button" className="row-action remove-site" aria-label={'删除网站 ' + site.name} title="删除网站" onClick={remove}>
          <Trash2 size={16} aria-hidden="true"/>
        </button>}
      </div>
    )}
  </GlassCard>
}
