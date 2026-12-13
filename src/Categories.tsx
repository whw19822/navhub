import { useRef, useState, type FormEvent } from 'react'
import { confirmButton, dialogSurface, formField, secondaryButton } from './fieldStyles'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { ArrowLeft, Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import { GlassButton } from '@/components/liquid-glass'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogFooter, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { CategorySelect } from './CategorySelect'
import { toast } from '@/components/liquid-glass/glass-toast'
import type { Catalog, Category, CategoryIcon, Save } from '../catalog'
import { CategorySymbol, IconPicker } from './CategoryIcons'
import { SortList } from './SortList'

export function Categories({ data, save, open, close }: { data: Catalog, save: Save, open: boolean, close: () => void }) {
  const [rows, setRows] = useState(data.categories)
  const [draft, setDraft] = useState('')
  const [rename, setRename] = useState<number | null>(null)
  const [newIcon, setNewIcon] = useState<CategoryIcon>('folder')
  const [picking, setPicking] = useState<number | 'new' | null>(null)
  const target = rows.find(row => row.id === picking)
  const draftIcon = rows.find(row => row.id === rename)?.icon ?? newIcon
  const [remove, setRemove] = useState<Category>()
  const [transfer, setTransfer] = useState<Record<number, number>>({})
  const [destination, setDestination] = useState<number>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const temporary = useRef(-1)
  const form = useRef<HTMLFormElement>(null)

  function chooseIcon(icon: CategoryIcon) {
    if (picking === 'new') setNewIcon(icon)
    else setRows(rows.map(row => row.id === picking ? { ...row, icon } : row))
    setPicking(null)
  }

  function count(id: number) {
    return data.sites.filter(site => (transfer[site.categoryId] ?? site.categoryId) === id).length
  }

  function reset() {
    setDraft('')
    setNewIcon('folder')
    setError('')
    setRename(null)
  }

  function prepare() {
    const name = draft.trim()
    if (!name || name === '全部' || rows.some(row => row.id !== rename && row.name.toLowerCase() === name.toLowerCase())) {
      setError('请输入有效且不重复的分类名，不能使用“全部”')
      return
    }
    return rename === null ? [...rows, { id: temporary.current--, name, icon: newIcon }]
      : rows.map(row => row.id === rename ? { ...row, name } : row)
  }

  function addOrRename(e: FormEvent) {
    e.preventDefault()
    const next = prepare()
    if (next) {
      setRows(next)
      reset()
    }
  }

  function discard(row: Category, target?: number) {
    if (target !== undefined) {
      const next = { ...transfer, [row.id]: target }
      for (const [from, to] of Object.entries(next)) {
        if (to === row.id) next[Number(from)] = target
      }
      setTransfer(next)
    }
    setRows(rows.filter(r => r.id !== row.id))
    setRemove(undefined)
    setDestination(undefined)
    reset()
  }

  async function commit() {
    const categories = draft.trim() || rename !== null ? prepare() : rows
    if (!categories || busy) return
    setBusy(true)
    try {
      await save('categories', 'PUT', { categories, transfer })
      close()
      toast.success('分类已更新')
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败')
    } finally { setBusy(false) }
  }

  return <GlassDialog open={open} onOpenChange={next => { if (!next && !busy) close() }}>
    <GlassDialogContent initialFocus="content" {...dialogSurface}>
      <GlassDialogTitle>{picking !== null ? '选择分类图标' : remove ? '将网站移至其他分类' : '管理分类'}</GlassDialogTitle>
      {picking !== null ? <>
        <div className="flex items-center gap-3">
          <GlassButton material="tinted" className={secondaryButton} icon={<ArrowLeft/>} iconPosition="start" onClick={() => setPicking(null)}>返回</GlassButton>
          <span className="truncate text-sm text-[var(--secondary)]">{target?.name || draft.trim() || '新分类'}</span>
        </div>
        <IconPicker value={target?.icon ?? newIcon} onPick={chooseIcon}/>
      </> : remove ? <>
        <p className="text-sm text-[var(--secondary)]">删除「{remove.name}」后，其中的 {count(remove.id)} 个网站会移至所选分类的末尾。</p>
        <CategorySelect label="移至" categories={rows.filter(row => row.id !== remove.id)} value={destination} onChange={setDestination}/>
        <div className="flex justify-end gap-2">
          <GlassButton material="tinted" className={secondaryButton} onClick={() => { setRemove(undefined); setDestination(undefined) }}>返回</GlassButton>
          <GlassButton disabled={!destination} material="tinted" className="primary-action"
            onClick={() => discard(remove, destination)}>移动并删除分类</GlassButton>
        </div>
      </> : <>
        <form className="flex items-center gap-2" ref={form} onSubmit={addOrRename}>
          <GlassButton type="button" material="tinted" className={secondaryButton + ' w-10 !px-0'} icon={<CategorySymbol icon={draftIcon}/>}
            aria-label="选择分类图标" title="选择分类图标" onClick={() => setPicking(rename ?? 'new')}/>
          <Field name="category" className="min-w-0 flex-1">
            <FieldLabel className="sr-only">分类名称</FieldLabel>
            <GlassInput {...formField} maxLength={24} value={draft} onValueChange={setDraft} clearLabel="清空名称"
              placeholder={rename === null ? '新分类名称' : '输入分类名称'}/>
          </Field>
          {rename !== null && <GlassButton type="button" material="tinted" className={secondaryButton + ' w-10 !px-0'} icon={<X/>} aria-label="取消重命名" onClick={reset}/>}
          <GlassButton type="submit" material="tinted" className={secondaryButton} icon={rename === null ? <Plus/> : <Check/>} disabled={!draft.trim()} iconPosition="start">
            {rename === null ? '添加' : '改名'}
          </GlassButton>
        </form>
        <p className="text-xs text-[var(--muted)]">点图标更换。拖动或依次点按两个手柄排序，保存后全员可见。</p>
        <div className="dialog-scroll min-h-0 overflow-y-auto">
          <SortList items={rows} change={setRows} className="space-y-1.5">
            {(row, grip) => <div className="category-row flex items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-2">
              {grip}
              <button type="button" className="row-action bg-[var(--wash)] text-[var(--accent)]!" aria-label={'更换' + row.name + '图标'}
                title="更换分类图标" onClick={() => setPicking(row.id)}>
                <CategorySymbol icon={row.icon}/>
              </button>
              <span className="min-w-0 flex-1 truncate text-sm font-medium" title={row.name}>{row.name}</span>
              <span className="text-xs tabular-nums text-[var(--muted)]">{count(row.id)}</span>
              <button className="row-action" aria-label={'重命名' + row.name} onClick={() => {
                setError('')
                setDraft(row.name)
                setRename(row.id)
                form.current?.querySelector('input')?.focus()
              }}><Pencil size={15}/></button>
              <button className="row-action hover:text-red-600! dark:hover:text-red-300! disabled:opacity-30" disabled={rows.length === 1}
                aria-label={'删除' + row.name} onClick={() => {
                  if (count(row.id)) setRemove(row)
                  else discard(row)
                }}><Trash2 size={15}/></button>
            </div>}
          </SortList>
        </div>
        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
        <form onSubmit={e => { e.preventDefault(); void commit() }}>
        <GlassDialogFooter>
          <GlassDialogClose disabled={busy}>取消</GlassDialogClose>
          <GlassDialogClose type="submit" variant="solid" className={confirmButton} disabled={busy}>{busy ? '保存中…' : '保存分类'}</GlassDialogClose>
        </GlassDialogFooter>
        </form>
      </>}
    </GlassDialogContent>
  </GlassDialog>
}
