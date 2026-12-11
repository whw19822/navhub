import { useCallback, useEffect, useRef, useState } from 'react'
import { defaults, type Catalog, type Save } from '../catalog'

const icons = new Map(defaults.map(([, domain, , image]) => [domain.replace(/^www\./, ''), image]))
export function logo(url: string) {
  if (!url) return
  const icon = icons.get(new URL(url).hostname.replace(/^www\./, ''))
  return icon && '/icons/' + icon + '.svg'
}

export function useCatalog(paused: boolean) {
  const [data, setData] = useState<Catalog>({ revision: 0, categories: [], sites: [], ip: '', isAdmin: false })
  const current = useRef(data)
  const [offline, setOffline] = useState(false)
  const apply = useCallback((next: Catalog) => {
    if (next.revision < current.current.revision) return
    current.current = next
    setData(next)
  }, [])

  const reload = useCallback(async (signal?: AbortSignal) => {
    if (document.hidden) return
    try {
      const { revision, ip, isAdmin } = current.current
      const res = await fetch('/api/catalog?since=' + revision, {
        signal, headers: { 'X-NavHub-View': ip + '/' + isAdmin },
      })
      if (!res.ok) throw new Error()
      if (res.status !== 204) {
        const next = await res.json()
        if (!signal?.aborted) apply(next)
      }
      setOffline(false)
    } catch {
      if (!signal?.aborted) setOffline(true)
    }
  }, [apply])
  useEffect(() => {
    if (paused) return
    const controller = new AbortController()
    const refresh = () => void reload(controller.signal)
    refresh()
    const timer = window.setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      controller.abort()
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [paused, reload])

  const save: Save = useCallback(async (path, method, body) => {
    const response = await fetch('/api/' + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'If-Match': '"' + current.current.revision + '"' },
      body: JSON.stringify(body),
    })
    const result = await response.json()
    if (!response.ok) {
      if (response.status === 403) await reload()
      throw new Error(result.message)
    }
    apply(result)
    return result
  }, [apply, reload])
  return { data, save, offline, reload }
}

// Normalize uploads locally so only a small raster icon is shared.
export async function readIcon(file: File) {
  if (file.size > 2 * 1024 * 1024) throw new Error('图标不能超过 2 MB')
  if (!/\.(png|jpe?g|webp|svg|ico|gif)$/i.test(file.name)) throw new Error('请选择 PNG、JPG、WebP、SVG、ICO 或 GIF 图片')
  const source = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = source
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')
    if (!ctx || !img.naturalWidth || !img.naturalHeight) throw new Error()
    const scale = 128 / Math.max(img.naturalWidth, img.naturalHeight)
    const w = img.naturalWidth * scale
    const h = img.naturalHeight * scale
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, (128 - w) / 2, (128 - h) / 2, w, h)
    return canvas.toDataURL('image/png')
  } catch {
    throw new Error('无法读取图片，请换一张图标')
  } finally {
    URL.revokeObjectURL(source)
  }
}

// Only the person editing a URL contacts its origin. Never send the path,
// credentials or the list of internal hosts to a third-party icon service.
export async function discoverIcon(origin: string, signal: AbortSignal) {
  const response = await fetch(new URL('/favicon.ico', origin), {
    credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', signal,
  })
  if (!response.ok || !response.body || !response.headers.get('content-type')?.startsWith('image/')) return null
  const reader = response.body.getReader()
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > 2 * 1024 * 1024) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  return readIcon(new File(chunks, 'favicon.ico', { type: response.headers.get('content-type')! }))
}
