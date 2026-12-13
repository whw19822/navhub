import { useState } from 'react'
import type { Site } from '../catalog'

type IconSite = Pick<Site, 'name' | 'url' | 'icon'>
const paths = ['/favicon.ico', '/favicon.svg', '/favicon.png', '/apple-touch-icon.png']
const gradients = [
  '#32837a, #085550', '#5a6266, #232729', '#506a70, #2b454a',
  '#326c70, #173f42', '#717779, #454b4d', '#454b4d, #121517', '#495f69, #24353c',
]

function initialBackground(hostname: string) {
  let hash = 2166136261
  for (const char of hostname.replace(/^www\./, '')) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0
  }
  return `linear-gradient(145deg, ${gradients[hash % gradients.length]})`
}

export function SiteIcon({ site }: { site: IconSite }) {
  const url = site.url ? new URL(site.url) : null
  const [failedUpload, setFailedUpload] = useState<string>()
  const upload = site.icon
  if (upload && upload !== failedUpload) {
    return <img alt="" className="size-full object-contain" src={upload} draggable={false}
      onError={() => setFailedUpload(upload)}/>
  }
  return <WebsiteIcon key={url?.origin} url={url} name={site.name}/>
}

function WebsiteIcon({ url, name }: { url: URL | null, name: string }) {
  const [index, setIndex] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const path = paths[index]
  const initial = Array.from(name.trim().toUpperCase())[0] || '?'

  // Display the site's image directly. Drawing it to a canvas would require CORS.
  return <span aria-hidden className="relative grid size-full place-items-center @container">
    {!loaded && <span className="grid size-full place-items-center rounded-[27%] text-[62cqw] leading-none font-bold text-white"
      style={{ background: initialBackground(url?.hostname ?? '') }}>{initial}</span>}
    {url && path && <img key={path} alt="" loading="lazy" referrerPolicy="no-referrer" draggable={false}
      src={url.origin + path} className="absolute inset-0 size-full object-contain" style={{ opacity: loaded ? 1 : 0 }}
      onLoad={() => setLoaded(true)} onError={() => { setLoaded(false); setIndex(index + 1) }}/>}
  </span>
}
