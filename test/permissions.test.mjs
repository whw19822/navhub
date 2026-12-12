import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import express from 'express'
import { createApi } from '../server/api.ts'
import { connect, readAdmins } from '../server/store.ts'

const adminIP = '109.131.16.44'
const memberIP = '192.0.2.10'
const local = '127.0.0.1'

async function setup(t, options = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'navhub-test-'))
  const file = join(dir, 'test.sqlite')
  const { api, db } = createApi(file, options)
  const server = express().use('/api', api).listen(0, local)
  await once(server, 'listening')
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    db.close()
    rmSync(dir, { recursive: true })
  })
  async function request(path = 'catalog', method = 'GET', body, status = 200, ip = adminIP, revision = 0) {
    const headers = { 'Content-Type': 'application/json', 'If-Match': '"' + revision + '"' }
    if (ip) headers['X-Forwarded-For'] = ip
    const res = await fetch('http://' + local + ':' + server.address().port + '/api/' + path, {
      headers, method, body: JSON.stringify(body),
    })
    const data = await res.json()
    assert.equal(res.status, status, method + ' ' + path + ' ' + (data.message || ''))
    return data
  }
  return { request, file, dir }
}

test('production ignores untrusted headers and restricts shared management', async t => {
  const { request } = await setup(t)
  const catalog = await request()
  assert.equal(catalog.ip, local)
  assert.equal(catalog.isAdmin, false)
  assert.ok(!('admins' in catalog))
  const site = { name: 'Test', url: 'https://example.com', categoryId: catalog.categories[0].id }
  const next = await request('sites', 'POST', site, 200, adminIP, catalog.revision)
  assert.equal(next.sites.length, catalog.sites.length + 1)
  assert.ok(!('admins' in next))
  for (const [path, method] of [['backup', 'GET'], ['admins', 'PUT'], ['restore', 'POST'], ['categories', 'PUT'],
    ['sites/order', 'PUT'], ['sites/1', 'DELETE'], ['sites/1', 'PUT']]) {
    await request(path, method, undefined, 403, adminIP, next.revision)
  }
  assert.deepEqual(await request(), next)
})

test('members edit only sites added from their IP, including after backup restore', async t => {
  const { request } = await setup(t, { trustedProxy: local })
  const initial = await request()
  const other = '192.0.2.11'
  const input = { name: 'Team', url: 'https://example.org/', categoryId: initial.categories[0].id, creatorIp: other }
  const created = await request('sites', 'POST', input, 200, memberIP, initial.revision)
  const site = created.sites.find(entry => entry.url === input.url)
  assert.deepEqual(created.ownedSiteIds, [site.id])
  assert.ok(!('creatorIp' in site))
  const path = 'sites/' + site.id
  await request(path, 'PUT', input, 403, other, created.revision)
  await request(path, 'DELETE', undefined, 403, memberIP, created.revision)
  await request('sites/order', 'PUT', {}, 403, memberIP, created.revision)
  const edited = await request(path, 'PUT', { ...input, name: 'Updated' }, 200, memberIP, created.revision)
  assert.equal(edited.sites.find(entry => entry.id === site.id).name, 'Updated')
  const changed = await request(path, 'PUT', input, 200, adminIP, edited.revision)
  assert.deepEqual(changed.ownedSiteIds, [])
  const backup = await request('backup')
  const restored = await request('restore', 'POST', { backup }, 200, adminIP, changed.revision)
  await request(path, 'PUT', input, 403, other, restored.revision)
  await request(path, 'PUT', input, 200, memberIP, restored.revision)
})

test('development permits localhost, admin list changes persist across connections', async t => {
  const { request, file } = await setup(t, { development: true })
  const current = await request('catalog', 'GET', undefined, 200, '')
  assert.ok(current.isAdmin)
  assert.equal(current.admins[0].ip, adminIP)
  const update = (admins, status) => request('admins', 'PUT', { admins }, status, '', current.revision)
  await update([], 400)
  await update([{ ip: 'invalid' }], 400)
  await update([{ ip: memberIP }, { ip: '::ffff:' + memberIP }], 400)
  const next = await update([{ ip: memberIP, note: 'test' }], 200)
  assert.ok(next.isAdmin)
  const reopened = connect(file)
  try { assert.deepEqual(readAdmins(reopened).map(row => ({ ...row })), next.admins) }
  finally { reopened.close() }
})

test('trusted proxy resolves one client, protects active admin and enforces revocation', async t => {
  const { request } = await setup(t, { trustedProxy: local })
  const current = await request()
  assert.ok(current.isAdmin)
  const member = () => request('catalog', 'GET', undefined, 200, memberIP)
  assert.equal((await member()).isAdmin, false)
  await request('admins', 'PUT', { admins: [{ ip: memberIP }] }, 400, adminIP, current.revision)
  const next = await request('admins', 'PUT', { admins: [...current.admins, { ip: memberIP }] }, 200, adminIP, current.revision)
  assert.ok((await member()).isAdmin)
  await request('admins', 'PUT', { admins: current.admins }, 200, adminIP, next.revision)
  assert.equal((await member()).isAdmin, false)
  await request('backup', 'GET', undefined, 403, memberIP)
})

test('restore validates data, preserves order, snapshots previous data and optionally restores admins', async t => {
  const { request, dir } = await setup(t, { trustedProxy: local })
  const current = await request()
  const backup = await request('backup')
  const extra = { ip: memberIP, note: 'test' }
  const next = await request('admins', 'PUT', { admins: [...current.admins, extra] }, 200, adminIP, current.revision)
  const changed = await request('sites/1', 'DELETE', undefined, 200, adminIP, next.revision)
  const restore = (backup, status, revision = changed.revision, includeAdmins = false) =>
    request('restore', 'POST', { backup, includeAdmins }, status, adminIP, revision)
  await restore(backup, 409, next.revision)
  await restore({ ...backup, sites: [...backup.sites, backup.sites[0]] }, 400)
  await restore({ ...backup, sites: [{ ...backup.sites[0], categoryId: 9999 }] }, 400)
  await restore({ ...backup, admins: [extra] }, 400, changed.revision, true)
  assert.deepEqual(await request(), changed)
  const restored = await restore(backup, 200)
  assert.deepEqual(restored.sites, current.sites)
  assert.deepEqual(restored.categories, current.categories)
  assert.deepEqual(restored.admins, next.admins)
  assert.equal(restored.revision, changed.revision + 1)
  const folder = join(dir, 'backups')
  const files = readdirSync(folder)
  assert.equal(files.length, 1)
  const previous = JSON.parse(readFileSync(join(folder, files[0]), 'utf8'))
  assert.deepEqual(previous.sites, changed.sites)
  const full = await restore(backup, 200, restored.revision, true)
  assert.deepEqual(full.admins, current.admins)
})
