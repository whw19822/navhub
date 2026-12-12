import express, { type ErrorRequestHandler, type Request } from 'express'
import { backupLimitMB, type Category, type Catalog, type Directory } from '../catalog.ts'
import { connect, readAdmins, readCatalog } from './store.ts'
import { Invalid, loopback, normalizeIP, validateAdmins, validateCategory, validateSite } from './validation.ts'
import { replaceAdmins, restore, snapshot } from './backup.ts'

export function createApi(file: string, options: { development?: boolean, trustedProxy?: string } = {}) {
  const proxy = normalizeIP(options.trustedProxy)
  if (options.trustedProxy && !proxy) throw new Error('TRUSTED_PROXY_IP 必须是单个 IP 地址')
  const db = connect(file)
  const api = express.Router()
  // The admin undo action re-posts a deleted site. Preserve its original owner
  // without exposing creator IPs to the browser or accepting them in a form.
  const removed = new Map<number, { url: string, creatorIp: string | null }>()

  function access(req: Request) {
    const peer = normalizeIP(req.socket.remoteAddress)
    // Accept a single address only from a configured proxy that overwrites this header.
    const ip = proxy && peer === proxy ? normalizeIP(req.get('X-Forwarded-For')) : peer
    const local = !!options.development && loopback(peer) && !req.get('X-Forwarded-For') && !req.get('Forwarded')
    const isAdmin = local || !!db.prepare('SELECT 1 FROM admins WHERE ip=?').get(ip)
    return { ip, local, isAdmin }
  }
  function view(req: Request, catalog: Directory): Catalog {
    const { ip, isAdmin } = access(req)
    const ownedSiteIds = ip ? db.prepare('SELECT id FROM sites WHERE creatorIp=?').all(ip).map(row => Number(row.id)) : []
    return { ...catalog, ip, isAdmin, ownedSiteIds, admins: isAdmin ? readAdmins(db) : undefined }
  }
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (req.get('Sec-Fetch-Site') === 'cross-site') return res.status(403).json({ message: '不允许跨站请求' })
    next()
  })
  api.get('/catalog', (req, res) => {
    const { ip, isAdmin } = access(req)
    if (req.get('X-NavHub-View') === ip + '/' + isAdmin &&
        req.query.since === String(db.prepare('SELECT revision FROM catalog_state').get()?.revision)) {
      return res.status(204).end()
    }
    res.json(view(req, readCatalog(db)))
  })

  const json = express.json({ limit: '128kb' })
  const forbidden = { message: '只有管理员可以执行此操作' }
  type Change = (req: Request, current: Directory) => void
  // Order, category transfers and the revision counter must commit together.
  function write(change: Change, permission: 'admin' | 'add' | 'edit' = 'admin'): express.RequestHandler {
    return (req, res) => {
      db.exec('BEGIN IMMEDIATE')
      try {
        // Permissions may have changed while a request body was uploading.
        const { ip, isAdmin } = access(req)
        if (!isAdmin && permission !== 'add') {
          const ownsSite = permission === 'edit' && ip &&
            db.prepare('SELECT 1 FROM sites WHERE id=? AND creatorIp=?').get(Number(req.params.id), ip)
          if (!ownsSite) {
            db.exec('ROLLBACK')
            return res.status(403).json(permission === 'edit' ? { message: '只能编辑当前 IP 添加的网站' } : forbidden)
          }
        }
        const current = readCatalog(db)
        if (req.get('If-Match') !== '"' + current.revision + '"') {
          db.exec('ROLLBACK')
          return res.status(409).json({ message: '目录已被其他人修改。请关闭编辑，刷新后再试。' })
        }
        change(req, current)
        db.exec('UPDATE catalog_state SET revision=revision+1')
        const result = view(req, readCatalog(db))
        db.exec('COMMIT')
        res.json(result)
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    }
  }

  const saveSite: Change = (req, { categories, sites }) => {
    const { name, url, categoryId, tags, icon } = validateSite(req.body, new Set(categories.map(c => c.id)))
    const labels = JSON.stringify(tags)
    const id = Number(req.params.id)
    if (sites.some(s => s.url === url && s.id !== id)) throw new Invalid('这个网址已添加')
    const first = Number(db.prepare('SELECT COALESCE(MIN(position),0) AS pos FROM sites WHERE categoryId=?').get(categoryId)?.pos) - 1
    if (req.method === 'POST') {
      const { ip, isAdmin } = access(req)
      const previous = isAdmin ? removed.get(req.body.id) : undefined
      const creatorIp = previous?.url === url ? previous.creatorIp : ip || null
      db.prepare('INSERT INTO sites (name,url,categoryId,tags,icon,position,creatorIp) VALUES (?,?,?,?,?,?,?)')
        .run(name, url, categoryId, labels, icon, first, creatorIp)
      if (previous) removed.delete(req.body.id)
    } else {
      const old = sites.find(s => s.id === id)
      if (!old) throw new Invalid('网站已被移除')
      db.prepare('UPDATE sites SET name=?, url=?, categoryId=?, tags=?, icon=?, position=COALESCE(?, position) WHERE id=?')
        .run(name, url, categoryId, labels, icon, old.categoryId !== categoryId ? first : null, id)
    }
  }
  api.post('/sites', json, write(saveSite, 'add'))
  api.put('/sites/order', json, write(({ body }, { categories, sites }) => {
    const order: number[] = body?.order
    if (!Array.isArray(order) || order.length !== sites.length || new Set(order).size !== sites.length) {
      throw new Invalid('网站列表已变化，请刷新后重试')
    }
    const positions = new Map(order.map((id, index) => [id, index]))
    const update = db.prepare('UPDATE sites SET position=? WHERE id=?')
    for (const { id } of categories) {
      const group = sites.filter(site => site.categoryId === id)
      if (group.some(site => !positions.has(site.id))) throw new Invalid('无效的网站顺序')
      group.sort((a, b) => positions.get(a.id)! - positions.get(b.id)!)
        .forEach((site, index) => update.run(index, site.id))
    }
  }))

  api.put('/sites/:id', json, write(saveSite, 'edit'))

  // All remaining routes are administrator-only, including downloads.
  api.use((req, res, next) => {
    if (!access(req).isAdmin) return res.status(403).json(forbidden)
    next()
  })
  api.get('/backup', (_req, res) => {
    const backup = snapshot(db, readCatalog(db))
    res.attachment('navhub-' + backup.exportedAt.replace(/[:.]/g, '-') + '.json').json(backup)
  })
  api.post('/restore', express.json({ limit: (backupLimitMB + 1) + 'mb' }), write((req, current) => {
    const { ip, local } = access(req)
    restore(db, file, current, req.body?.backup, req.body?.includeAdmins === true, ip, local)
    removed.clear()
  }))
  api.use(json)
  api.put('/admins', write(req => {
    const { ip, local } = access(req)
    replaceAdmins(db, validateAdmins(req.body?.admins, ip, local))
  }))

  api.put('/categories', write(({ body }, { categories, sites }) => {
    const rows: Category[] = body?.categories
    if (!Array.isArray(rows) || !rows.length) throw new Invalid('请至少保留一个分类')
    const ids = new Map<number, number>()
    const names = new Set<string>()
    rows.forEach((row, index) => {
      if (!Number.isSafeInteger(row?.id) || !row.id || ids.has(row.id) || typeof row.name !== 'string') throw new Invalid('无效分类')
      const previous = categories.find(c => c.id === row.id)
      const { name, icon } = validateCategory({ ...row, icon: row.icon ?? previous?.icon ?? 'folder' }, names)
      if (row.id < 0) {
        const result = db.prepare('INSERT INTO categories(name,position,icon) VALUES (?,?,?)').run(name, index, icon)
        ids.set(row.id, Number(result.lastInsertRowid))
      } else {
        if (!previous) throw new Invalid('找不到分类')
        db.prepare('UPDATE categories SET name=?,position=?,icon=? WHERE id=?').run(name, index, icon, row.id)
        ids.set(row.id, row.id)
      }
    })
    for (const old of categories) {
      if (ids.has(old.id)) continue
      const items = sites.filter(site => site.categoryId === old.id)
      if (items.length) {
        const target = ids.get(body.transfer?.[old.id])
        if (!target) throw new Invalid('请为已有网站选择保留的分类')
        const last = Number(db.prepare('SELECT COALESCE(MAX(position),-1) AS pos FROM sites WHERE categoryId=?').get(target)?.pos)
        const move = db.prepare('UPDATE sites SET categoryId=?,position=? WHERE id=?')
        items.forEach(({ id }, i) => move.run(target, last + i + 1, id))
      }
      db.prepare('DELETE FROM categories WHERE id=?').run(old.id)
    }
  }))

  api.delete('/sites/:id', write(req => {
    const id = Number(req.params.id)
    const row = db.prepare('DELETE FROM sites WHERE id=? RETURNING url,creatorIp').get(id)
    if (!row) throw new Invalid('网站已被移除')
    const entry = { url: String(row.url), creatorIp: row.creatorIp == null ? null : String(row.creatorIp) }
    removed.set(id, entry)
    setTimeout(() => { if (removed.get(id) === entry) removed.delete(id) }, 60_000).unref()
  }))
  api.use((_req, res) => { res.status(404).json({ message: '接口不存在' }) })
  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof Invalid) res.status(400).json({ message: err.message })
    else if (err.status === 400 || err.status === 413) res.status(err.status).json({ message: err.status === 413 ? '提交的数据过大' : '数据格式错误' })
    else {
      console.error(err)
      res.status(500).json({ message: '保存失败，请稍后再试' })
    }
  }
  api.use(onError)
  return { api, db }
}
