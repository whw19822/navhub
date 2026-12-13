import { useRef, useState } from 'react'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Archive, Check, Download, Pencil, Plus, ShieldCheck, Trash2, Upload, X } from 'lucide-react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogFooter, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { toast } from '@/components/liquid-glass/glass-toast'
import { backupLimitMB, type Admin, type Backup, type Catalog, type Save } from '../catalog'
import { confirmButton, dialogSurface, formField, secondaryButton } from './fieldStyles'

type Props = { data: Catalog, open: boolean, save: Save, close: () => void, restored: () => void }
const panel = 'rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4'
const tabs = [
  { value: 'admins', label: '管理员', icon: <ShieldCheck/> },
  { value: 'backup', label: '备份与恢复', icon: <Archive/> },
]

export function Administration({ data, open, save, close, restored }: Props) {
  const admins = data.admins ?? []
  const [tab, setTab] = useState('admins')
  const [editing, setEditing] = useState('')
  const [ip, setIP] = useState('')
  const [note, setNote] = useState('')
  const [remove, setRemove] = useState<Admin>()
  const [pending, setPending] = useState<{ name: string, backup: Backup }>()
  const [includeAdmins, setIncludeAdmins] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const form = useRef<HTMLFormElement>(null)

  function edit(row?: Admin) {
    setEditing(row?.ip ?? '')
    setIP(row?.ip ?? '')
    setNote(row?.note ?? '')
    setError('')
    if (row) form.current?.querySelector('input')?.focus()
  }

  async function updateAdmins() {
    if (busy) return
    const entry = { ip, note }
    const rows = remove ? admins.filter(a => a.ip !== remove.ip)
      : editing ? admins.map(a => a.ip === editing ? entry : a) : [...admins, entry]
    setBusy(true)
    try {
      await save('admins', 'PUT', { admins: rows })
      setRemove(undefined)
      edit()
      toast.success(remove ? '已移除管理员' : editing ? '管理员已更新' : '已添加管理员')
    } catch (e) { setError(e instanceof Error ? e.message : '保存失败') }
    finally { setBusy(false) }
  }

  async function preview(input: File) {
    setError('')
    if (input.size > backupLimitMB * 1024 * 1024) return setError('备份文件不能超过 ' + backupLimitMB + ' MB')
    setBusy(true)
    try {
      const backup = JSON.parse(await input.text())
      if (backup?.format !== 'navhub' || backup.version !== 1 || !Array.isArray(backup.categories)
        || !backup.categories.length || !Array.isArray(backup.sites) || !Array.isArray(backup.admins)) throw new Error()
      setIncludeAdmins(false)
      setPending({ name: input.name, backup })
    } catch { setError('无法读取文件，请选择 NavHub 导出的 JSON 备份') }
    finally { setBusy(false) }
  }

  async function restore() {
    if (!pending || busy) return
    setBusy(true)
    try {
      await save('restore', 'POST', { backup: pending.backup, includeAdmins })
      restored()
      close()
      toast.success('目录已恢复，原数据已备份到服务器')
    } catch (e) { setError(e instanceof Error ? e.message : '恢复失败') }
    finally { setBusy(false) }
  }

  const confirming = !!pending || !!remove
  return <GlassDialog open={open} onOpenChange={next => { if (!next && !busy) close() }}>
    <GlassDialogContent initialFocus="content" {...dialogSurface}>
      <GlassDialogTitle>{pending ? '确认恢复目录？' : remove ? '移除管理员？' : '管理员与备份'}</GlassDialogTitle>
      {!confirming && <GlassTabs aria-label="管理选项" options={tabs} value={tab}
        className="shrink-0 [&_button]:flex-1 [&_button]:px-2! [&_button[aria-checked=false]]:text-[var(--secondary)] [&_button[aria-checked=true]]:text-[var(--on-primary)]!"
        highlightClassName="bg-[var(--primary)]"
        onValueChange={next => { if (!busy) { setError(''); setTab(next) } }}/>}
      <div className="dialog-scroll min-h-0 space-y-4 overflow-y-auto px-0.5 py-1 text-sm">
        {pending ? <>
          <div className={panel}>
            <p className="break-all font-semibold">{pending.name}</p>
            <p className="mt-2 text-[var(--secondary)]">{pending.backup.categories.length} 个分类 · {pending.backup.sites.length} 个网站</p>
          </div>
          <p className="leading-6">将覆盖当前的 {data.categories.length} 个分类和 {data.sites.length} 个网站，对整个部门生效。恢复前会在服务器上自动备份当前数据。</p>
          <Checkbox label={'同时替换管理员名单（' + pending.backup.admins.length + ' 人）'}
            color="#0e705f" checked={includeAdmins} onChange={setIncludeAdmins} disabled={busy}/>
        </> : remove ? <p className="break-all leading-6">{remove.note && remove.note + ' · '}{remove.ip} 将失去管理权限，仍可浏览目录和添加网站。</p>
          : tab === 'admins' ? <>
            <p className="break-all text-[var(--secondary)]">当前访问 IP <strong className="font-semibold text-[var(--ink)]">{data.ip}</strong>
              {!admins.some(a => a.ip === data.ip) && ' · 本地开发'}</p>
            <form ref={form} onSubmit={e => { e.preventDefault(); void updateAdmins() }} className="space-y-2">
              <Field name="ip">
                <FieldLabel className="sr-only">管理员 IP</FieldLabel>
                <GlassInput {...formField} name="ip" required autoComplete="off" maxLength={45} value={ip} onValueChange={setIP}
                  disabled={busy || editing === data.ip} clearLabel="清空地址" placeholder="输入 IPv4 或 IPv6 地址"/>
              </Field>
              <div className="flex items-center gap-2">
                <Field name="note" className="min-w-0 flex-1">
                  <FieldLabel className="sr-only">管理员备注</FieldLabel>
                  <GlassInput {...formField} name="note" maxLength={32} value={note} onValueChange={setNote}
                    disabled={busy} clearLabel="清空备注" placeholder="备注（选填）"/>
                </Field>
                {editing && <GlassButton icon={<X/>} material="tinted" className={secondaryButton + ' w-10 !px-0'} disabled={busy} aria-label="取消编辑" onClick={() => edit()}/>}
                <GlassButton type="submit" material="tinted" className="primary-action" icon={editing ? <Check/> : <Plus/>}
                  iconPosition="start" disabled={!ip.trim() || busy}>{editing ? '保存' : '添加'}</GlassButton>
              </div>
            </form>
            <div className="space-y-2">
              {admins.map(row => <div key={row.ip} className={panel + ' flex items-center gap-2 p-2.5!'}>
                <ShieldCheck size={19} className="shrink-0 text-[var(--accent)]"/>
                <div className="min-w-0 flex-1">
                  <p className="break-all font-medium tabular-nums">{row.ip}</p>
                  {row.note && <p className="break-all text-xs text-[var(--muted)]">{row.note}</p>}
                </div>
                <button className="row-action" aria-label={'编辑 ' + row.ip} disabled={busy} onClick={() => edit(row)}><Pencil size={15}/></button>
                <button className="row-action hover:text-red-600! dark:hover:text-red-300! disabled:opacity-30"
                  disabled={busy || admins.length === 1 || row.ip === data.ip} aria-label={'移除 ' + row.ip}
                  onClick={() => { setError(''); setRemove(row) }}><Trash2 size={15}/></button>
              </div>)}
            </div>
            <p className="text-xs text-[var(--muted)]">至少保留一位管理员，无法移除当前访问 IP。</p>
          </> : <>
            <div className={panel}>
              <h3 className="font-semibold">导出数据</h3>
              <p className="my-3 leading-6 text-[var(--secondary)]">备份包含网站、分类、标签、图标、排序和管理员名单，请妥善保管。</p>
              <GlassButton asChild material="tinted" className="primary-action" icon={<Download/>} iconPosition="start">
                <a download href="/api/backup">导出 JSON 备份</a>
              </GlassButton>
            </div>
            <div className={panel}>
              <h3 className="font-semibold">从备份恢复</h3>
              <p className="my-3 leading-6 text-[var(--secondary)]">选择 JSON 文件后可预览数量，确认后才会覆盖。默认保留当前管理员。</p>
              <input type="file" hidden ref={file} accept=".json,application/json" aria-label="选择备份文件" onChange={e => {
                const input = e.currentTarget.files?.[0]
                e.currentTarget.value = ''
                if (input) void preview(input)
              }}/>
              <GlassButton material="tinted" className={secondaryButton} icon={<Upload/>} iconPosition="start" disabled={busy} onClick={() => file.current?.click()}>选择备份文件</GlassButton>
            </div>
          </>}
      </div>
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      {confirming ? <form onSubmit={e => { e.preventDefault(); void (pending ? restore() : updateAdmins()) }}>
        <GlassDialogFooter>
          <GlassButton size="lg" material="tinted" className={secondaryButton} disabled={busy} onClick={() => { setPending(undefined); setRemove(undefined); setError('') }}>取消</GlassButton>
          <GlassDialogClose type="submit" variant="solid" className={confirmButton} disabled={busy}>{busy ? '处理中…' : pending ? '确认恢复' : '确认移除'}</GlassDialogClose>
        </GlassDialogFooter>
      </form> : <GlassDialogFooter><GlassDialogClose disabled={busy}>完成</GlassDialogClose></GlassDialogFooter>}
    </GlassDialogContent>
  </GlassDialog>
}
