import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { NUTRIENTS, fmt, totalsFor } from './nutrition'
import type { NutrientKey, Nutrients } from './types'

export function Icon({ name, size = 22 }: { name: 'plus' | 'scan' | 'search' | 'close' | 'leaf' | 'chart' | 'book' | 'settings' | 'back' | 'next' | 'check' | 'water' | 'download' | 'star'; size?: number }) {
  const paths = {
    plus: 'M12 5v14M5 12h14', scan: 'M4 8V4h4m8 0h4v4M4 16v4h4m8 0h4v-4M7 8v8m3-8v8m4-8v8m3-8v8',
    search: 'm20 20-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z', close: 'm6 6 12 12M6 18 18 6',
    leaf: 'M20 4C8 2 2 8 5 15c3 7 16 5 15-11ZM6 18 16 8', chart: 'M4 19h16M7 15V9m5 6V4m5 11v-4',
    book: 'M12 5v15M3 4c4-1 6 0 9 2 3-2 5-3 9-2v14c-4-1-6 0-9 2-3-2-5-3-9-2Z',
    settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2',
    back: 'm14 5-7 7 7 7', next: 'm10 5 7 7-7 7', check: 'm5 12 4 4L19 6',
    water: 'M12 3C9 8 5 11 5 15a7 7 0 0 0 14 0c0-4-4-7-7-12Z',
    download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
    star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z',
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}

export function Modal({ title, children, onClose, wide = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => { const dialog = ref.current!; dialog.showModal(); return () => dialog.close() }, [])
  return <dialog ref={ref} className={`modal ${wide ? 'modal-wide' : ''}`} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
    <div className="modal-inner"><header className="modal-head"><h2 id={id}>{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={onClose}><Icon name="close" /></button></header>{children}</div>
  </dialog>
}

export function ErrorText({ message }: { message: string }) {
  return message ? <p className="error" role="alert">{message}</p> : null
}

export function NutrientValues({ nutrients }: { nutrients: Nutrients }) {
  return <div className="food-macros">{(['calories', 'protein', 'carbs', 'fat'] as NutrientKey[]).map((key) => <span key={key}>
    <strong>{nutrients[key] === undefined ? '—' : fmt(nutrients[key]!, key === 'calories' ? 0 : 1)}</strong> {key === 'calories' ? 'kcal' : `${key === 'protein' ? 'P' : key === 'carbs' ? 'C' : 'F'} (g)`}
  </span>)}</div>
}

export function NutrientTable({ totals, targets = {}, divisor = 1, onNutrient }: {
  totals: ReturnType<typeof totalsFor>; targets?: Nutrients; divisor?: number; onNutrient?: (key: NutrientKey) => void
}) {
  return <div className="nutrient-table">{['Energy & macros', 'Minerals', 'Vitamins'].map((group) => <section key={group}>
    <h3>{group}</h3>{NUTRIENTS.filter((n) => n.group === group).map(({ key, label, unit }) => {
      const total = totals[key], target = targets[key], value = total.value / divisor, missing = total.total - total.known
      const content = <><div><span>{label}</span><small>{total.total === 0 ? 'No foods logged' : total.known === 0 ? 'Not reported' : missing ? `${missing} food${missing === 1 ? '' : 's'} missing data` : `${total.known} food${total.known === 1 ? '' : 's'} reporting`}</small></div>
        <div className="nutrient-amount"><strong>{total.known ? fmt(value) : '—'}</strong> <span>{unit}</span>{target ? <small>of {fmt(target)} {unit}</small> : null}</div>
        {target ? <div className="nutrient-track"><span style={{ width: `${Math.min(100, value / target * 100)}%` }} /></div> : null}</>
      return onNutrient ? <button className="nutrient-row" key={key} onClick={() => onNutrient(key)}>{content}</button> : <div className="nutrient-row" key={key}>{content}</div>
    })}
  </section>)}</div>
}
