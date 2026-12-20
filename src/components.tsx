import { useId, type ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Inbox, LoaderCircle } from 'lucide-react'

export function Button({ variant = 'primary', icon, children, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; icon?: ReactNode }) {
  return <button className={`ds-button ds-button-${variant} ${className}`} {...props}>{icon}{children}</button>
}

export function TextInput({ label, error, id, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  const generated = useId()
  const inputId = id ?? generated
  return <FormField label={label} error={error} htmlFor={inputId}><input id={inputId} className="ds-input" {...props} /></FormField>
}

export function PermissionGate({ allowed, children }: { allowed: boolean; children: ReactNode }) {
  return allowed ? children : null
}

export function StatusBadge({ tone, children }: { tone: 'success' | 'warning' | 'danger'; children: ReactNode }) {
  return <span className={`status status-${tone}`}><span />{children}</span>
}

export function FormField({ label, error, children, htmlFor }: { label: string; error?: string; children: ReactNode; htmlFor?: string }) {
  const content = <>{<span>{label}</span>}{children}{error && <small role="alert">{error}</small>}</>
  return htmlFor ? <div className="form-field"><label htmlFor={htmlFor}>{label}</label>{children}{error && <small role="alert">{error}</small>}</div> : <label className="form-field">{content}</label>
}

export function MoneyInput({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const id = useId()
  return <FormField label={label} htmlFor={id}><div className="input-addon"><input id={id} inputMode="decimal" value={(value / 100).toFixed(2)} onChange={(event) => onChange(Math.round(Number(event.target.value) * 100))} /><span>د.ج</span></div></FormField>
}

export function DatePicker({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId()
  return <FormField label={label} htmlFor={id}><div className="input-icon"><CalendarDays size={17} aria-hidden="true" /><input id={id} type="date" value={value} onChange={(event) => onChange(event.target.value)} /></div></FormField>
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="empty-state"><Inbox size={32} /><strong>{title}</strong><p>{description}</p></div>
}

export function ConfirmDialog({ open, title, confirmLabel, cancelLabel, onConfirm, onCancel }: { open: boolean; title: string; confirmLabel: string; cancelLabel: string; onConfirm: () => void; onCancel: () => void }) {
  if (!open) return null
  return <div className="dialog-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onCancel() }}><div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dialog-title" tabIndex={-1} onKeyDown={(event) => { if (event.key === 'Escape') onCancel() }}><h2 id="dialog-title">{title}</h2><div className="dialog-actions"><Button variant="secondary" onClick={onCancel}>{cancelLabel}</Button><Button autoFocus onClick={onConfirm}>{confirmLabel}</Button></div></div></div>
}

type Column<T> = { key: keyof T | string; label: string; render?: (row: T) => ReactNode }

export function DataTable<T extends { id: string }>({ columns, rows, loading, pagination, previousLabel, nextLabel }: { columns: Column<T>[]; rows: T[]; loading?: boolean; pagination: string; previousLabel: string; nextLabel: string }) {
  return <div className="table-wrap">
    <div className="table-scroll">
      <table>
        <thead><tr>{columns.map((column) => <th scope="col" key={String(column.key)}>{column.label}</th>)}</tr></thead>
        <tbody>
          {loading ? <tr><td colSpan={columns.length}><div className="loading" role="status" aria-live="polite"><LoaderCircle className="spin" size={22} /></div></td></tr> : rows.map((row) => <tr key={row.id}>{columns.map((column) => <td key={String(column.key)}>{column.render ? column.render(row) : String(row[column.key as keyof T] ?? '')}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
    <div className="pagination"><span>{pagination}</span><div><button type="button" aria-label={previousLabel}><ChevronRight size={17} aria-hidden="true" /></button><button type="button" className="page-active" aria-current="page">1</button><button type="button">2</button><button type="button">3</button><button type="button" aria-label={nextLabel}><ChevronLeft size={17} aria-hidden="true" /></button></div></div>
  </div>
}
