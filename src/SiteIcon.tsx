import type { Site } from '../catalog'
import { logo } from './data'

export function SiteIcon({ site }: { site: Site }) {
  const src = site.icon || logo(site.url)
  return src ? <img alt="" loading="lazy" className="size-full object-contain" src={src} draggable={false}/> :
    <span aria-hidden className="flex size-full items-center justify-center rounded-lg bg-blue-600 font-semibold text-white">{Array.from(site.name)[0]?.toUpperCase()}</span>
}
