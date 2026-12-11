import { useState, type ReactNode } from 'react'
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'

type Item = { id: number, name: string }

function SortItem({ item, children, pick, picked }: { pick: () => void, picked: boolean, item: Item, children: (grip: ReactNode) => ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id })
  const grip = <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners}
    onClick={pick} aria-pressed={picked || isDragging} aria-label={'排序 ' + item.name} title="拖动排序，或按空格后用方向键调整"
    className="grip flex size-8 shrink-0 touch-none items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--wash)] hover:text-[var(--accent)]">
    <GripVertical size={18}/>
  </button>
  return <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 5 : undefined }}
    className={'relative min-w-0 ' + (isDragging ? 'drop-shadow-xl' : '')}>
    {children(grip)}
  </li>
}

export function SortList<T extends Item>({ items, change, children, className }: {
  items: T[], change: (next: T[]) => void, children: (item: T, grip: ReactNode) => ReactNode, className: string
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const [selected, setSelected] = useState<number>()
  function move(fromId: number, toId: number) {
    const from = items.findIndex(item => item.id === fromId)
    const to = items.findIndex(item => item.id === toId)
    if (from !== -1 && to !== -1 && from !== to) change(arrayMove(items, from, to))
  }
  function pick(id: number) {
    if (selected === undefined) return setSelected(id)
    move(selected, id)
    setSelected(undefined)
  }
  return <DndContext onDragStart={() => setSelected(undefined)} sensors={sensors} collisionDetection={closestCenter}
    accessibility={{ screenReaderInstructions: { draggable: '按空格开始排序，方向键移动，再按空格完成，按 Escape 取消。' } }}
    onDragEnd={({ active, over }) => {
      if (over) move(Number(active.id), Number(over.id))
    }}>
    <SortableContext items={items} strategy={rectSortingStrategy}>
      <ul className={className}>
        {items.map(item => <SortItem key={item.id} item={item} picked={selected === item.id} pick={() => pick(item.id)}>{grip => children(item, grip)}</SortItem>)}
      </ul>
    </SortableContext>
  </DndContext>
}
