import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { GlassButton } from '@/components/liquid-glass'

function apply(dark: boolean) {
  const root = document.documentElement
  root.classList.toggle('dark', dark)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#101523' : '#f6f8fc')
}

export function ThemeButton() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== 'navhub-theme') return
      const enabled = event.newValue === 'dark' || (!event.newValue && matchMedia('(prefers-color-scheme: dark)').matches)
      apply(enabled)
      setDark(enabled)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function toggle() {
    apply(!dark)
    setDark(!dark)
    try {
      localStorage.setItem('navhub-theme', dark ? 'light' : 'dark')
    } catch {
      // The selection still applies to the current page when storage is unavailable.
    }
  }

  const label = dark ? '切换到浅色模式' : '切换到深色模式'
  return <GlassButton className="w-12 !px-0 bg-[#edf2fb] text-slate-700 dark:bg-[#27324a] dark:text-amber-200"
    material="tinted" size="lg" aria-label={label} title={label} icon={dark ? <Sun/> : <Moon/>} onClick={toggle}/>
}
