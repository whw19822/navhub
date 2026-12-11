import { useRef, useState, type FormEvent } from 'react'
import { formField } from './fieldStyles'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { ImagePlus, Link2, Tags, Trash2, Type, Upload } from 'lucide-react'
import {
  GlassDialog, GlassDialogContent, GlassDialogTitle, GlassDialogFooter, GlassDialogClose,
} from '@/components/liquid-glass/glass-dialog'
import { GlassInput, GlassInputError } from '@/components/liquid-glass/glass-input'
import { GlassButton } from '@/components/liquid-glass'
import { CategorySelect } from './CategorySelect'
import { toast } from '@/components/liquid-glass/glass-toast'
import { normalizeUrl, type Category, type Save, type Site } from '../catalog'
import { logo, readIcon } from './data'

type EditorProps = {
  site?: Site
  categories: Category[]
  categoryId: number
  open: boolean
  close: () => void
  save: Save
  select: (id: number) => void
}

export function Editor({ site, categories, categoryId, open, close, save, select }: EditorProps) {
  const [group, setGroup] = useState(site?.categoryId ?? categoryId)
  const [icon, setIcon] = useState(site?.icon ?? null)
  const [address, setAddress] = useState(site?.url ?? '')
  const [uploading, setUploading] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const preview = icon || logo(normalizeUrl(address) || '')
  async function upload(image: File) {
    setUploading(true)
    setError('')
    try { setIcon(await readIcon(image)) }
    catch (e) { setError(e instanceof Error ? e.message : '图标上传失败') }
    finally { setUploading(false) }
  }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || uploading) return
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') ?? '').trim()
    const url = normalizeUrl(String(form.get('url') ?? ''))
    const tags = [...new Set(String(form.get('tags') ?? '').split(/[,，、]/).map(tag => tag.trim()).filter(Boolean))]
    if (!name) return setError('请填写网站名称')
    if (!url) return setError('请填写有效网址，例如 example.com')
    setBusy(true)
    try {
      await save(site ? 'sites/' + site.id : 'sites', site ? 'PUT' : 'POST', { name, url, categoryId: group, tags, icon })
      select(group)
      close()
      toast.success(site ? '已保存修改' : '已添加「' + name + '」')
    } catch (e) {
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
            select(entry.categoryId)
            toast.success('已恢复到分类首位')
          } catch { toast.error('无法恢复，请检查网址是否已存在') }
        } },
      })
    } catch { setError('移除失败，请重试') }
    finally { setBusy(false) }
  }

  return <GlassDialog open={open} onOpenChange={next => { if (!next && !busy) close() }}>
    <GlassDialogContent initialFocus="input[name=name]" tint={0.99} blur={18} dim={0.38} className="[--glass-tint:#f6f8fc] dark:[--glass-tint:#1b2335] text-slate-900 dark:text-slate-100">
      <div className="flex items-center justify-between">
        <GlassDialogTitle>{site ? '编辑网站' : '添加网站'}</GlassDialogTitle>
        {site && <button className="flex items-center gap-1 text-sm text-red-600 dark:text-red-300" disabled={busy} onClick={() => remove(site)}>
          <Trash2 size={15}/>移除
        </button>}
      </div>
      <form method="dialog" onSubmit={submit} className="flex min-h-0 flex-col">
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
              <p className="mt-1.5 text-xs text-[var(--muted)]">支持 PNG、JPG、WebP、SVG、ICO、GIF，最大 2 MB</p>
            </div>
          </div>
          <Field name="name" className="grid gap-1.5">
            <FieldLabel className="field-label">网站名称</FieldLabel>
            <GlassInput {...formField} name="name" required maxLength={50} autoComplete="off" defaultValue={site?.name} start={<Type />} clearLabel="清空名称" placeholder="例如 GitHub"/>
            <GlassInputError match="valueMissing">请填写网站名称</GlassInputError>
          </Field>
          <Field name="url" className="grid gap-1.5">
            <FieldLabel className="field-label">网址</FieldLabel>
            <GlassInput {...formField} name="url" inputMode="url" required maxLength={2048} autoComplete="off" value={address} onValueChange={setAddress} start={<Link2 />} clearLabel="清空网址" placeholder="https://example.com"/>
            <GlassInputError match="valueMissing">请填写网址</GlassInputError>
          </Field>
          <Field name="tags" className="grid gap-1.5">
            <FieldLabel className="field-label">标签</FieldLabel>
            <GlassInput {...formField} name="tags" autoComplete="off" defaultValue={site?.tags?.join('，')} start={<Tags />} clearLabel="清空标签" placeholder="用逗号分隔，例如 设计，灵感"/>
          </Field>
          <CategorySelect label="分类" categories={categories} value={group} onChange={setGroup}/>
          {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
        </div>
        <GlassDialogFooter>
          <GlassDialogClose disabled={busy}>取消</GlassDialogClose>
          <GlassDialogClose type="submit" variant="solid" disabled={busy || uploading}>{busy ? '保存中…' : site ? '保存' : '添加'}</GlassDialogClose>
        </GlassDialogFooter>
      </form>
    </GlassDialogContent>
  </GlassDialog>
}
