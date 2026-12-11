import { isIP } from 'node:net'
import { categoryIcons, normalizeUrl, type Admin, type Category, type Site } from '../catalog.ts'

export class Invalid extends Error {}

export function normalizeIP(value: unknown): string {
  if (typeof value !== 'string') return ''
  const ip = value.trim()
  if (isIP(ip) === 4) return ip
  if (isIP(ip) !== 6 || ip.includes('%')) return ''
  const canonical = new URL('http://[' + ip + ']').hostname.slice(1, -1)
  const mapped = /^::ffff:([a-f0-9]+):([a-f0-9]+)$/.exec(canonical)
  if (!mapped) return canonical
  const high = parseInt(mapped[1], 16)
  const low = parseInt(mapped[2], 16)
  return [high >> 8, high & 255, low >> 8, low & 255].join('.')
}

export function loopback(ip: string) {
  return ip === '::1' || ip.startsWith('127.')
}

export function validateAdmins(rows: unknown, currentIP: string, local: boolean): Admin[] {
  if (!Array.isArray(rows) || !rows.length) throw new Invalid('请至少保留一位管理员')
  const ips = new Set<string>()
  const admins = rows.map(row => {
    const ip = normalizeIP(row?.ip)
    if (!ip || loopback(ip) || ip === '0.0.0.0' || ip === '::') throw new Invalid('请输入有效的非回环 IPv4 或 IPv6 地址')
    if (ips.has(ip)) throw new Invalid('该 IP 已在管理员名单中')
    const note = row.note ?? ''
    if (typeof note !== 'string' || note.trim().length > 32) throw new Invalid('管理员备注最多 32 个字符')
    ips.add(ip)
    return { ip, note: note.trim() }
  })
  if (!local && !ips.has(currentIP)) throw new Invalid('请保留当前访问 IP 的管理员权限')
  return admins
}

export function validateCategory(row: Category, names: Set<string>) {
  if (typeof row?.name !== 'string') throw new Invalid('无效分类')
  const name = row.name.trim()
  if (!name || name.length > 24 || name === '全部' || names.has(name.toLowerCase())) {
    throw new Invalid('分类名称不能为空、重复或使用“全部”，最多 24 个字符')
  }
  if (typeof row.icon !== 'string' || !Object.hasOwn(categoryIcons, row.icon)) throw new Invalid('请选择预置分类图标')
  names.add(name.toLowerCase())
  return { id: row.id, name, icon: row.icon }
}

function validIcon(icon: unknown) {
  if (icon === null) return true
  if (typeof icon !== 'string' || icon.length > 100000 || !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(icon)) return false
  const bytes = Buffer.from(icon.substring(22), 'base64')
  return bytes.length > 32 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
    && bytes.readUInt32BE(16) === 128 && bytes.readUInt32BE(20) === 128
}

export function validateSite(row: Site, categoryIds: Set<number>) {
  const { name, url, categoryId, tags = [], icon = null } = row ?? {}
  const href = typeof url === 'string' && normalizeUrl(url)
  if (!href || href.length > 2048 || typeof name !== 'string' || !name.trim() || name.trim().length > 50 || !categoryIds.has(categoryId)) {
    throw new Invalid('请检查网站名称、网址和分类')
  }
  if (!validIcon(icon)) throw new Invalid('请重新上传网站图标')
  if (!Array.isArray(tags) || tags.length > 6 || tags.some(tag => typeof tag !== 'string' || !tag.trim() || tag.length > 24)) {
    throw new Invalid('最多添加 6 个标签，每个不超过 24 个字符')
  }
  return { name: name.trim(), url: href, categoryId, tags: [...new Set(tags.map(tag => tag.trim()))], icon }
}
