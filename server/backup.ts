import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import type { Admin, Backup, Directory } from '../catalog.ts'
import { readAdmins } from './store.ts'
import { Invalid, normalizeIP, validateAdmins, validateCategory, validateSite } from './validation.ts'

export function snapshot(db: DatabaseSync, { categories, sites }: Directory): Backup {
  const creators = new Map(db.prepare('SELECT id,creatorIp FROM sites WHERE creatorIp IS NOT NULL').all()
    .map(row => [Number(row.id), String(row.creatorIp)]))
  return {
    format: 'navhub', version: 1, exportedAt: new Date().toISOString(), categories, admins: readAdmins(db),
    sites: sites.map(site => ({ ...site, creatorIp: creators.get(site.id) })),
  }
}

export function replaceAdmins(db: DatabaseSync, admins: Admin[]) {
  db.exec('DELETE FROM admins')
  const insert = db.prepare('INSERT INTO admins(ip,note) VALUES (?,?)')
  for (const { ip, note } of admins) insert.run(ip, note)
}

function checkId(ids: Set<number>, id: number) {
  if (!Number.isSafeInteger(id) || id <= 0 || id >= Number.MAX_SAFE_INTEGER || ids.has(id)) {
    throw new Invalid('备份中的编号无效或重复')
  }
  ids.add(id)
}

// Called inside the same write transaction as the revision check.
export function restore(db: DatabaseSync, file: string, current: Directory, backup: Backup,
  includeAdmins: boolean, ip: string, local: boolean) {
  if (backup?.format !== 'navhub' || backup.version !== 1 || !Array.isArray(backup.categories)
    || !backup.categories.length || !Array.isArray(backup.sites) || !Array.isArray(backup.admins)) {
    throw new Invalid('请选择受支持的 NavHub 备份文件')
  }
  const ids = new Set<number>()
  const names = new Set<string>()
  const categories = backup.categories.map(row => {
    checkId(ids, row?.id)
    return validateCategory(row, names)
  })
  const siteIds = new Set<number>()
  const urls = new Set<string>()
  const sites = backup.sites.map(row => {
    checkId(siteIds, row?.id)
    if (!Array.isArray(row.tags) || row.icon === undefined) throw new Invalid('备份中的网站信息不完整')
    const site = validateSite(row, ids)
    if (urls.has(site.url)) throw new Invalid('备份中有重复网址')
    urls.add(site.url)
    const creatorIp = row.creatorIp == null ? null : normalizeIP(row.creatorIp)
    if (creatorIp === '') throw new Invalid('备份中的网站创建者 IP 无效')
    return { ...site, id: row.id, creatorIp }
  })
  const admins = includeAdmins ? validateAdmins(backup.admins, ip, local) : null

  const before = snapshot(db, current)
  const directory = join(dirname(file), 'backups')
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const name = 'before-restore-' + before.exportedAt.replace(/[:.]/g, '-') + '.json'
  writeFileSync(join(directory, name), JSON.stringify(before), { flag: 'wx', mode: 0o600 })

  db.exec('DELETE FROM sites; DELETE FROM categories')
  const addCategory = db.prepare('INSERT INTO categories(id,name,icon,position) VALUES (?,?,?,?)')
  categories.forEach(({ id, name, icon }, index) => addCategory.run(id, name, icon, index))
  const addSite = db.prepare('INSERT INTO sites(id,name,url,categoryId,tags,icon,position,creatorIp) VALUES (?,?,?,?,?,?,?,?)')
  sites.forEach(({ id, name, url, categoryId, tags, icon, creatorIp }, index) =>
    addSite.run(id, name, url, categoryId, JSON.stringify(tags), icon, index, creatorIp))
  if (admins) replaceAdmins(db, admins)
}
