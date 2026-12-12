import { useState } from 'react'
import type { Site } from '../catalog'

type IconSite = Pick<Site, 'name' | 'url' | 'icon'>
const paths = ['/favicon.ico', '/favicon.svg', '/favicon.png', '/apple-touch-icon.png']

export function SiteIcon({ site }: { site: IconSite }) {
  const origin = site.url ? new URL(site.url).origin : ''
  const [failedUpload, setFailedUpload] = useState<string>()
  const upload = site.icon
  if (upload && upload !== failedUpload) {
    return <img alt="" className="size-full object-contain" src={upload} draggable={false}
      onError={() => setFailedUpload(upload)}/>
  }
  return <WebsiteIcon key={origin} origin={origin} name={site.name}/>
}

function WebsiteIcon({ origin, name }: { origin: string, name: string }) {
  const [index, setIndex] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const path = paths[index]
  const initial = Array.from(name.trim())[0]?.toUpperCase() || '?'

  // Display the site's image directly. Drawing it to a canvas would require CORS.
  return <span aria-hidden className="relative grid size-full place-items-center">
    {!loaded && <span className="flex size-full items-center justify-center rounded-lg bg-blue-600 font-semibold text-white">{initial}</span>}
    {origin && path && <img key={path} alt="" loading="lazy" referrerPolicy="no-referrer" draggable={false}
      src={origin + path} className="absolute inset-0 size-full object-contain" style={{ opacity: loaded ? 1 : 0 }}
      onLoad={() => setLoaded(true)} onError={() => { setLoaded(false); setIndex(index + 1) }}/>}
  </span>
}
