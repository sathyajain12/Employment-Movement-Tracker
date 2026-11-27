import { forwardRef, useImperativeHandle, useRef } from 'react'

// A row of single-choice chips with radio semantics. Arrow keys move between chips,
// Enter or Space picks one, and Tab leaves the group (roving tabindex).
export const ChipGroup = forwardRef(function ChipGroup({ label, options, value, onChange, invalid, describedBy }, ref) {
  const chips = useRef([])
  const focusIndex = Math.max(0, options.findIndex((o) => o.value === value))

  useImperativeHandle(ref, () => ({ focus: () => chips.current[focusIndex]?.focus() }), [focusIndex])

  const onKeyDown = (e, index) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (step) {
      e.preventDefault()
      chips.current[(index + step + options.length) % options.length]?.focus()
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      chips.current[e.key === 'Home' ? 0 : options.length - 1]?.focus()
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onChange(options[index].value)
    }
  }

  return (
    <div role="radiogroup" aria-label={label} aria-invalid={invalid || undefined} aria-describedby={describedBy} className="flex flex-wrap gap-2">
      {options.map((option, index) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            ref={(el) => { chips.current[index] = el }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={index === focusIndex ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(e) => onKeyDown(e, index)}
            className={`min-h-11 rounded-full border px-4 text-sm font-medium transition-colors ${
              selected
                ? 'border-teal-700 bg-teal-700 text-white'
                : `bg-white text-slate-800 hover:bg-teal-50 ${invalid ? 'border-rose-600' : 'border-slate-300'}`
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
})
