import { useEffect, useRef, useState, type FormEvent } from 'react'
import { formField } from './fieldStyles'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { ImagePlus, Link2, Tags, Type, Upload } from 'lucide-react'
import {
  GlassDialog, GlassDialogContent, GlassDialogTitle, GlassDialogFooter, GlassDialogClose,
} from '@/components/liquid-glass/glass-dialog'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { GlassButton } from '@/components/liquid-glass'
import { CategorySelect } from './CategorySelect'
import { toast } from '@/components/liquid-glass/glass-toast'
import { normalizeUrl, type Category, type Save, type Site } from '../catalog'
import { discoverIcon, logo, readIcon } from './data'

type EditorProps = {
  site?: Site
  categories: Category[]
  categoryId: number
  open: boolean
  close: () => void
  save: Save
  select: (id: number, url: string) => void
  removing?: boolean
  seed?: string
}

export function Editor({ site, categories, categoryId, open, close, save, select, removing, seed = '' }: EditorProps) {
  const [group, setGroup] = useState(site?.categoryId ?? categoryId)
  const [icon, setIcon] = useState(site?.icon ?? null)
  const initialUrl = normalizeUrl(seed)
  const [address, setAddress] = useState(site?.url ?? initialUrl ?? '')
  const lookup = useRef<{ origin: string, controller: AbortController, result: Promise<string | null> } | null>(null)
  const [detected, setDetected] = useState<{origin: string, icon: string} | null>(null)
  const href = normalizeUrl(address)
  const origin = href ? new URL(href).origin : ''
  const preset = logo(href || '')
  const automatic = detected?.origin === origin ? detected.icon : null
  useEffect(() => {
    if (!open || icon || !origin || preset) return
    return () => {
      lookup.current?.controller.abort()
      lookup.current = null
    }
  }, [open, origin, icon, preset])

  function detect() {
    if (!origin || icon || preset || automatic) return Promise.resolve(automatic)
    if (lookup.current?.origin === origin) return lookup.current.result
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 2200)
    const result = discoverIcon(origin, controller.signal).then(value => {
      if (!value || controller.signal.aborted) return null
      setDetected({ origin, icon: value })
      return value
    }).catch(() => null).finally(() => clearTimeout(timeout))
    lookup.current = { origin, controller, result }
    return result
  }
  const [uploading, setUploading] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const preview = icon || preset || automatic
  async function upload(image: File) {
    setUploading(true)
    setError('')
    try { setIcon(await readIcon(image)) }
    catch (e) { setError(e instanceof Error ? e.message : '图标上传失败') }
    finally { setUploading(false) }
  }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [invalid, setInvalid] = useState<{field: string, message: string}>()
  function feedback(field: string) {
    const failed = invalid?.field === field
    return {
      'aria-invalid': failed || undefined,
      'aria-describedby': failed ? 'site-field-error' : undefined,
      onInput: () => { if (failed) setInvalid(undefined) },
    }
  }
  function message(field: string) {
    return invalid?.field === field && <p className="field-error" id="site-field-error" role="alert">{invalid.message}</p>
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || uploading) return
    const element = event.currentTarget
    const form = new FormData(element)
    setError('')
    setInvalid(undefined)
    function fail(field: string, message: string) {
      setInvalid({ field, message })
      requestAnimationFrame(() => element.querySelector<HTMLInputElement>(`input[name="${field}"]`)?.focus())
    }
    const name = String(form.get('name') ?? '').trim()
    const url = normalizeUrl(String(form.get('url') ?? ''))
    const tags = [...new Set(String(form.get('tags') ?? '').split(/[,，、]/).map(tag => tag.trim()).filter(Boolean))]
    if (!name) return fail('name', '请填写网站名称')
    if (!url || url.length > 2048) return fail('url', '请填写有效网址，例如 example.com 或 http://intranet/')
    if (tags.length > 6 || tags.some(tag => tag.length > 24)) return fail('tags', '最多 6 个标签，每个不超过 24 个字符')
    setBusy(true)
    try {
      await save(site ? 'sites/' + site.id : 'sites', site ? 'PUT' : 'POST', { name, url, categoryId: group, tags, icon: icon || await detect() })
      select(group, url)
      close()
      toast.success(site ? '已保存修改' : '已添加「' + name + '」')
    } catch (e) {
      if (e instanceof Error && e.message === '这个网址已添加') return fail('url', e.message)
      setError(e instanceof Error ? e.message : '保存失败，请重试')
    } finally { setBusy(false) }
  }

  async function remove(entry: Site) {
    setBusy(true)
    try {
      await save('sites/' + entry.id, 'DELETE')
      close()
      toast('已移除「' + entry.name + '」', {
        action: { label: '撤销', onAction: async () => {
          try {
            await save('sites', 'POST', entry)
            select(entry.categoryId, entry.url)
            toast.success('已恢复到分类首位')
          } catch { toast.error('无法恢复，请检查网址是否已存在') }
        } },
      })
    } catch { setError('移除失败，请重试') }
    finally { setBusy(false) }
  }

  if (site && removing) return <GlassDialog open={open} onOpenChange={next => { if (!next && !busy) close() }}>
    <GlassDialogContent initialFocus="content" tint={0.99} className="[--glass-tint:#f6f8fc] dark:[--glass-tint:#1b2335]">
      <GlassDialogTitle>移除网站？</GlassDialogTitle>
      <p className="break-all text-sm">将从部门目录中移除「{site.name}」，所有成员都会看到此更改。</p>
      {error && <p role="alert" className="field-error">{error}</p>}
      <GlassDialogFooter>
        <GlassDialogClose disabled={busy}>取消</GlassDialogClose>
        <button className="rounded-full bg-red-700 px-5 font-medium text-white" disabled={busy} onClick={() => remove(site)}>{busy ? '移除中…' : '确认移除'}</button>
      </GlassDialogFooter>
    </GlassDialogContent>
  </GlassDialog>

  return <GlassDialog open={open} onOpenChange={next => { if (!next && !busy) close() }}>
    <GlassDialogContent initialFocus="input[name=name]" tint={0.99} blur={18} dim={0.38} className="[--glass-tint:#f6f8fc] dark:[--glass-tint:#1b2335] text-slate-900 dark:text-slate-100">
      <GlassDialogTitle>{site ? '编辑网站' : '添加网站'}</GlassDialogTitle>
      <form noValidate onSubmit={submit} className="flex min-h-0 flex-col">
        <div className="dialog-scroll min-h-0 space-y-4 overflow-y-auto px-1 pt-1 pb-4">
          <div className="flex items-center gap-3">
            <span className="brand-icon">{preview ? <img className="size-full object-contain" src={preview} alt="图标预览"/> : <ImagePlus className="text-slate-400"/>}</span>
            <input hidden ref={file} type="file" aria-label="选择网站图标" accept=".png,.jpg,.jpeg,.webp,.ico,.svg,.gif"
              onChange={event => {
                const image = event.currentTarget.files?.[0]
                event.currentTarget.value = ''
                if (image) void upload(image)
              }}/>
            <div className="min-w-0">
              <div className="flex items-center gap-3">
                <GlassButton type="button" size="sm" icon={<Upload/>} iconPosition="start" disabled={uploading || busy} onClick={() => file.current?.click()}>
                  {uploading ? '处理中…' : icon ? '更换图标' : '上传图标'}
                </GlassButton>
                {icon && <button type="button" className="text-xs text-blue-700 dark:text-blue-300" onClick={() => setIcon(null)}>恢复默认</button>}
              </div>
              <p className="mt-1.5 text-xs text-[var(--muted)]">{automatic && !icon ? '已识别网站图标' : '自动识别，也可上传图片（最大 2 MB）'}</p>
            </div>
          </div>
          <Field name="name" className="grid gap-1.5">
            <FieldLabel className="field-label">网站名称</FieldLabel>
            <GlassInput {...formField} name="name" {...feedback('name')} required maxLength={50} autoComplete="off" defaultValue={site?.name ?? (initialUrl ? '' : seed.slice(0, 50))} start={<Type />} clearLabel="清空名称" placeholder="例如 GitHub"/>
            {message('name')}
          </Field>
          <Field name="url" className="grid gap-1.5">
            <FieldLabel className="field-label">网址</FieldLabel>
            <GlassInput {...formField} name="url" {...feedback('url')} onBlur={() => { void detect() }} inputMode="url" required maxLength={2048} autoComplete="off" value={address} onValueChange={setAddress} start={<Link2 />} clearLabel="清空网址" placeholder="https://example.com"/>
            {message('url')}
          </Field>
          <Field name="tags" className="grid gap-1.5">
            <FieldLabel className="field-label">标签</FieldLabel>
            <GlassInput {...formField} name="tags" {...feedback('tags')} autoComplete="off" defaultValue={site?.tags?.join('，')} start={<Tags />} clearLabel="清空标签" placeholder="逗号分隔，最多 6 个"/>
            {message('tags')}
          </Field>
          <CategorySelect label="分类" categories={categories} value={group} onChange={setGroup}/>
        </div>
        {error && <p role="alert" className="field-error">{error}</p>}
        <GlassDialogFooter>
          <GlassDialogClose disabled={busy}>取消</GlassDialogClose>
          <GlassDialogClose type="submit" variant="solid" disabled={busy || uploading}>{busy ? '保存中…' : site ? '保存' : '添加'}</GlassDialogClose>
        </GlassDialogFooter>
      </form>
    </GlassDialogContent>
  </GlassDialog>
}
