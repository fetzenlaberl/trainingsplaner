/**
 * Shared Tailwind classes for toolbar buttons. The grey look comes from `.app-button` (index.css,
 * components layer), so a colour added behind it always wins: `${buttonClass} bg-emerald-700
 * hover:bg-emerald-600`. The text colour follows by itself (white, dark on yellow).
 */
export const buttonClass =
  'app-button flex min-h-10 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40'

export const dangerButtonClass = `${buttonClass} enabled:hover:bg-red-700 enabled:hover:text-white`

export const inputClass =
  'min-h-10 rounded-md border border-slate-600 bg-slate-800 px-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none'

/** A button that stays pressed (switch): green when on. */
export function toggleButtonClass(on: boolean): string {
  return `flex min-h-10 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors ${
    on ? 'bg-emerald-600 text-white hover:bg-emerald-500' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
  }`
}
