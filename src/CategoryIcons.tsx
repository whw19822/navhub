import {
  Archive, BookOpen, BriefcaseBusiness, CalendarDays, ChartColumn, Check, ClipboardCheck,
  Cloud, CodeXml, Database, FileText, Folder, Gamepad2, Globe, GraduationCap, Image,
  LayoutDashboard, Mail, Megaphone, MessagesSquare, Music, Network, Newspaper, Palette,
  Rocket, Server, Sheet, ShieldCheck, ShoppingCart, Sparkles, SquareTerminal, Star, Target,
  Users, Video, Wallet, Wrench, type LucideIcon,
} from 'lucide-react'
import { categoryIcons, type CategoryIcon } from '../catalog'

const symbols: Record<CategoryIcon, LucideIcon> = {
  folder: Folder, sparkles: Sparkles, palette: Palette, code: CodeXml, briefcase: BriefcaseBusiness, gamepad: Gamepad2,
  users: Users, messages: MessagesSquare, mail: Mail, video: Video, calendar: CalendarDays, tasks: ClipboardCheck,
  book: BookOpen, graduation: GraduationCap, file: FileText, sheet: Sheet, archive: Archive, newspaper: Newspaper,
  chart: ChartColumn, dashboard: LayoutDashboard, target: Target, wallet: Wallet, cart: ShoppingCart, megaphone: Megaphone,
  cloud: Cloud, database: Database, server: Server, shield: ShieldCheck, network: Network, terminal: SquareTerminal,
  image: Image, music: Music, globe: Globe, tools: Wrench, star: Star, rocket: Rocket,
}

export function CategorySymbol({ icon, size = 18, className }: { icon: CategoryIcon, size?: number, className?: string }) {
  const Icon = symbols[icon] ?? Folder
  return <Icon aria-hidden="true" size={size} className={className}/>
}

export function IconPicker({ value, onPick }: { value: CategoryIcon, onPick: (icon: CategoryIcon) => void }) {
  return <div role="group" aria-label="预置图标" className="dialog-scroll grid min-h-0 grid-cols-5 gap-2 overflow-y-auto p-1 min-[440px]:grid-cols-6">
    {(Object.keys(categoryIcons) as CategoryIcon[]).map(icon =>
      <button type="button" key={icon} aria-pressed={icon === value} title={categoryIcons[icon]}
        onClick={() => onPick(icon)}
        className="relative flex min-h-15 flex-col items-center justify-center gap-1 rounded-2xl border border-slate-200/70 bg-white/75 text-slate-700 transition-colors hover:bg-blue-50 hover:text-blue-700 aria-pressed:border-blue-400 aria-pressed:bg-blue-100 aria-pressed:text-blue-800 dark:border-white/10 dark:bg-[#263047] dark:text-slate-200 dark:hover:bg-blue-400/15 dark:hover:text-blue-200 dark:aria-pressed:border-blue-400 dark:aria-pressed:bg-blue-500/25 dark:aria-pressed:text-blue-100">
        <CategorySymbol icon={icon} size={21}/>
        <span className="whitespace-nowrap text-[11px]">{categoryIcons[icon]}</span>
        {icon === value && <Check aria-hidden className="absolute right-1 top-1" size={12} strokeWidth={3}/>}
      </button>
    )}
  </div>
}
