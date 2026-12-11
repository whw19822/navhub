import express, { type ErrorRequestHandler, type Request } from 'express'
import { categoryIcons, normalizeUrl, type Category, type Catalog } from '../catalog.ts'
import { connect, readCatalog } from './store.ts'

class Invalid extends Error {}

function validIcon(icon: unknown) {
  if (icon === null) return true
  if (typeof icon !== 'string' || icon.length > 100000 || !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(icon)) return false
  const bytes = Buffer.from(icon.substring(22), 'base64')
  return bytes.length > 32 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
    && bytes.readUInt32BE(16) === 128 && bytes.readUInt32BE(20) === 128
}

export function createApi(file: string) {
  const db = connect(file)
  const api = express.Router()
  api.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next() })
  api.get('/catalog', (req, res) => {
    if (req.query.since === String(db.prepare('SELECT revision FROM catalog_state').get()?.revision)) {
      return res.status(204).end()
    }
    res.json(readCatalog(db))
  })
  api.use(express.json({ limit: '128kb' }))

  // Order, category transfers and the revision counter must commit together.
  function write(change: (req: Request, current: Catalog) => void): express.RequestHandler {
    return (req, res) => {
      db.exec('BEGIN IMMEDIATE')
      try {
        const current = readCatalog(db)
        if (req.get('If-Match') !== '"' + current.revision + '"') {
          db.exec('ROLLBACK')
          return res.status(409).json({ message: '目录已被其他人修改。请关闭编辑，刷新后再试。' })
        }
        change(req, current)
        db.exec('UPDATE catalog_state SET revision=revision+1')
        const result = readCatalog(db)
        db.exec('COMMIT')
        res.json(result)
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    }
  }

  api.put('/categories', write(({ body }, { categories, sites }) => {
    const rows: Category[] = body?.categories
    if (!Array.isArray(rows) || !rows.length) throw new Invalid('请至少保留一个分类')
    const ids = new Map<number, number>()
    const names = new Set<string>()
    rows.forEach((row, index) => {
      if (!Number.isSafeInteger(row?.id) || !row.id || ids.has(row.id) || typeof row.name !== 'string') throw new Invalid('无效分类')
      const name = row.name.trim()
      const previous = categories.find(c => c.id === row.id)
      const icon = row.icon ?? previous?.icon ?? 'folder'
      if (typeof icon !== 'string' || !Object.hasOwn(categoryIcons, icon)) throw new Invalid('请选择预置分类图标')
      if (!name || name.length > 24 || name === '全部' || names.has(name.toLowerCase())) {
        throw new Invalid('分类名称不能为空、重复或使用“全部”，最多 24 个字符')
      }
      names.add(name.toLowerCase())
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

  api.put('/sites/order', write(({ body }, { categories, sites }) => {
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

  const save = write((req, { categories, sites }) => {
    const { name, url, categoryId, tags = [], icon = null } = req.body ?? {}
    const href = typeof url === 'string' && normalizeUrl(url)
    if (!href || href.length > 2048 || typeof name !== 'string' || !name.trim() || name.trim().length > 50 || !categories.some(c => c.id === categoryId)) {
      throw new Invalid('请检查网站名称、网址和分类')
    }
    if (!validIcon(icon)) throw new Invalid('请重新上传网站图标')
    if (!Array.isArray(tags) || tags.length > 6 || tags.some(tag => typeof tag !== 'string' || !tag.trim() || tag.length > 24)) {
      throw new Invalid('最多添加 6 个标签，每个不超过 24 个字符')
    }
    const labels = JSON.stringify([...new Set(tags.map(tag => tag.trim()))])
    const id = Number(req.params.id)
    if (sites.some(s => s.url === href && s.id !== id)) throw new Invalid('这个网址已添加')
    const first = Number(db.prepare('SELECT COALESCE(MIN(position),0) AS pos FROM sites WHERE categoryId=?').get(categoryId)?.pos) - 1
    if (req.method === 'POST') {
      db.prepare('INSERT INTO sites (name,url,categoryId,tags,icon,position) VALUES (?,?,?,?,?,?)')
        .run(name.trim(), href, categoryId, labels, icon, first)
    } else {
      const old = sites.find(s => s.id === id)
      if (!old) throw new Invalid('网站已被移除')
      db.prepare('UPDATE sites SET name=?, url=?, categoryId=?, tags=?, icon=?, position=COALESCE(?, position) WHERE id=?')
        .run(name.trim(), href, categoryId, labels, icon, old.categoryId !== categoryId ? first : null, id)
    }
  })
  api.post('/sites', save)
  api.put('/sites/:id', save)
  api.delete('/sites/:id', write(req => {
    if (!db.prepare('DELETE FROM sites WHERE id=?').run(Number(req.params.id)).changes) throw new Invalid('网站已被移除')
  }))
  api.use((_req, res) => { res.status(404).json({ message: '接口不存在' }) })
  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof Invalid) res.status(400).json({ message: err.message })
    else if (err.status === 400 || err.status === 413) res.status(err.status).json({ message: '无法读取网站信息' })
    else {
      console.error(err)
      res.status(500).json({ message: '保存失败，请稍后再试' })
    }
  }
  api.use(onError)
  return { api, db }
}
