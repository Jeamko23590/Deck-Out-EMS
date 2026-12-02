import { useId } from 'react'
import type { EntryFeeOption } from '../types'
import { formatCurrency } from '../lib/format'
import '../styles/entry-fee-selector.css'

interface Props {
  options: EntryFeeOption[]
  value: string
  onChange: (id: string) => void
  disabled?: boolean
  error?: string
}

export function EntryFeeSelector({ options, value, onChange, disabled = false, error }: Props) {
  const id = useId()
  const selected = options.find((option) => option.id === value)
  return (
    <fieldset className="entry-picker" disabled={disabled} aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`}>
      <legend>Choose your entry</legend>
      <p className="entry-picker__hint" id={`${id}-hint`}>Select one option. Your choice sets the amount to pay.</p>
      <div className="entry-picker__options">
        {options.map((option) => (
          <label className={`entry-picker__card${value === option.id ? ' is-selected' : ''}`} key={option.id}>
            <input type="radio" name={id} value={option.id} checked={value === option.id}
              required aria-invalid={Boolean(error)} onChange={() => onChange(option.id)} />
            <span className="entry-picker__content">
              <span className="entry-picker__name">{option.label}</span>
              <strong className="entry-picker__price">{formatCurrency(option.amount)}</strong>
              <span className="entry-picker__state">{value === option.id ? 'Selected' : 'Select option'}</span>
            </span>
          </label>
        ))}
      </div>
      <div className="entry-picker__summary" aria-live="polite" aria-atomic="true">
        <span>{selected ? 'Your entry total' : 'Choose an option to continue'}</span>
        {selected && <strong>{formatCurrency(selected.amount)}</strong>}
      </div>
      {error && <p className="field__error" id={`${id}-error`} role="alert">{error}</p>}
    </fieldset>
  )
}
