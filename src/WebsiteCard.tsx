import type { ReactNode } from 'react'
import { Pencil, Star, Trash2 } from 'lucide-react'
import { GlassCard } from '@/components/liquid-glass'
import type { Site } from '../catalog'
import { SiteIcon } from './SiteIcon'

const cardOptics = {
  bendMode: 'bezel' as const, bendDepth: 0.16, refraction: 0.85, dispersion: 0.05,
  frostEdge: 0.8, saturation: 1.2, light: 0.2, rimShine: 0.3,
  inner: 0.18, reflection: 0.24, caustic: 0.12, mirror: 0.2, cursorLight: false,
  borderColor: '#ffffff', borderAlpha: 0.32, outlineColor: '#6684bb', outlineAlpha: 0.1, outlineWidth: 0.8,
  shadow: 0.22, shadowSoftness: 1.35, shadowOffset: 0.8,
  dark: { tint: 0.82, borderColor: '#ccdeff', borderAlpha: 0.12, outlineAlpha: 0.06 },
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
      <div className="min-w-0">
        <h3 className="truncate">{site.name}</h3>
        <p className="domain truncate" title={site.url}>{new URL(site.url).host.replace(/^www\./, '')}</p>
      </div>
    </div>
    <div className="tags">
      {labels.slice(0, 2).map(tag => <span key={tag} className="tag truncate" title={tag}>{tag}</span>)}
      {labels.length > 2 && <span className="tag extra" title={labels.slice(2).join('、')}>+{labels.length - 2}</span>}
    </div>
  </>
  return <GlassCard blur={8} tint={0.82} optics={cardOptics} className="site-card relative h-full rounded-[17px] [--glass-tint:#fff] dark:[--glass-tint:#1e273a] [&>span[aria-hidden]]:shadow-none!">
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
