import { useState } from 'react'
import { useInstall } from '../lib/install.js'
import { useDropdown } from '../lib/useDropdown.js'

function initials(name) {
  const words = name.replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean)
  return (words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] ?? '?').slice(0, 2)).toUpperCase()
}

// Initials avatar and name; the menu holds Sign out.
export function UserMenu({ name, email, onSignOut, signingOut }) {
  const { open, toggle, root, button, firstItem, panelId } = useDropdown()
  const { state: install, install: runInstall } = useInstall()
  const [showIosHint, setShowIosHint] = useState(false)

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
        type="button"
        className="flex min-h-11 items-center gap-2 rounded-full py-1 pr-2 pl-1 text-sm font-medium text-slate-800 transition-colors duration-150 hover:bg-slate-100"
        aria-haspopup="menu"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-700 text-sm font-semibold text-white" aria-hidden="true">
          {initials(name)}
        </span>
        <span className="hidden max-w-40 truncate sm:inline">{name}</span>
        <span aria-hidden="true" className="text-slate-600">▾</span>
        <span className="sr-only">Account menu for {name}</span>
      </button>
      {open && (
        <div id={panelId} role="menu" className="absolute right-0 z-40 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-1 shadow-lg transition-opacity duration-100 starting:opacity-0">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold text-slate-900">{name}</p>
            <p className="truncate text-[13px] text-slate-600">{email}</p>
          </div>
          <div className="my-1 h-px bg-slate-200" />
          {install === 'can-install' && (
            <button type="button" role="menuitem" onClick={runInstall}
              className="flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm font-medium text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus:bg-slate-100">
              Install app
            </button>
          )}
          {install === 'ios' && (
            <>
              <button type="button" role="menuitem" onClick={() => setShowIosHint((v) => !v)}
                className="flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm font-medium text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus:bg-slate-100">
                Add to Home Screen
              </button>
              {showIosHint && (
                <p className="px-3 pb-2 text-[13px] text-slate-700">In Safari, tap <strong>Share</strong> (the square with an arrow), then <strong>Add to Home Screen</strong>.</p>
              )}
            </>
          )}
          <button
            ref={firstItem}
            type="button"
            role="menuitem"
            className="flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm font-medium text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus:bg-slate-100"
            onClick={onSignOut}
            disabled={signingOut}
          >
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      )}
    </div>
  )
}
