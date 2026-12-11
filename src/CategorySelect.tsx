import type { CSSProperties } from 'react'
import {
  Select, SelectContent, SelectItem, SelectItemIndicator, SelectItemText, SelectLabel,
  SelectList, SelectTrigger, SelectValue,
} from '@ui-sdk/react/select'
import { Check, ChevronDown } from 'lucide-react'
import { GlassPopupAnchor, GlassPopupSurface, useGlassPopup } from '@/components/liquid-glass'
import { CategorySymbol } from './CategoryIcons'
import type { Category } from '../catalog'

type Props = {
  label: string
  categories: Category[]
  value?: number
  onChange: (id: number) => void
}

export function CategorySelect({ label, categories, value, onChange }: Props) {
  const selected = categories.find(c => c.id === value)
  const popup = useGlassPopup({ matchWidth: true, opening: 'stretch' })
  return <Select value={value == null ? null : String(value)} placeholder="选择分类"
    onValueChange={next => { if (typeof next === 'string') onChange(Number(next)) }}>
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      <SelectLabel className="field-label">{label}</SelectLabel>
      <SelectTrigger data-glass-host="" data-glass-fill=""
        className="relative flex h-12 items-center justify-between gap-2 overflow-clip rounded-full border border-slate-200 bg-[#e3ebfa] dark:border-slate-600 dark:bg-[#303e59] px-5 text-[15px] font-medium text-slate-950 dark:text-slate-50 [-webkit-tap-highlight-color:transparent]">
        <GlassPopupAnchor popup={popup}/>
        {selected && <CategorySymbol icon={selected.icon} className="shrink-0 text-[var(--secondary)]"/>}
        <SelectValue className="min-w-0 flex-1 truncate text-left"/>
        <ChevronDown size={16} className="shrink-0 text-[var(--secondary)]"/>
      </SelectTrigger>
    </div>
    <SelectContent data-glass-popup="" data-glass-skip="" sideOffset={12}
      className="w-(--anchor-width) rounded-3xl p-1.5 text-[15px] text-slate-950 dark:text-slate-50 outline-none [&>[data-glass-card-shadow]]:shadow-none!">
      <GlassPopupSurface popup={popup}/>
      <SelectList className="dialog-scroll max-h-[min(18rem,calc(var(--available-height,60vh)-1rem))] overflow-y-auto overscroll-contain rounded-[18px] outline-none">
        {categories.map(({ id, name, icon }, index) =>
          <SelectItem key={id} value={String(id)} style={{ '--glass-i': index } as CSSProperties}
            className="relative flex h-10 cursor-pointer items-center justify-between gap-2 rounded-2xl px-3.5 font-medium [-webkit-tap-highlight-color:transparent] data-[highlighted]:bg-slate-900/8 data-[selected]:bg-blue-600/12 data-[selected]:text-blue-900 dark:data-[highlighted]:bg-white/10 dark:data-[selected]:bg-blue-400/20 dark:data-[selected]:text-blue-100">
            <CategorySymbol icon={icon} className="shrink-0"/>
            <SelectItemText className="min-w-0 flex-1 truncate">{name}</SelectItemText>
            <SelectItemIndicator><Check size={16}/></SelectItemIndicator>
          </SelectItem>
        )}
      </SelectList>
    </SelectContent>
  </Select>
}
