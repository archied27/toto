import type { ReactNode } from 'react'

interface PageShellProps {
  title?: string
  subtitle?: string
  actions?: ReactNode
  onBack?: () => void
  children: ReactNode
  padded?: boolean
}

export default function PageShell({
  title,
  subtitle,
  actions,
  onBack,
  children,
  padded = false,
}: PageShellProps) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      {(title || onBack || actions) && (
        <header className="flex min-h-14 shrink-0 items-center gap-3 border-b border-border/60 px-4">
          {onBack && (
            <button
              type="button"
              aria-label="Go back"
              onClick={onBack}
              className="flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              {'‹'}
            </button>
          )}
          <div className="min-w-0 flex-1">
            {title && <h1 className="truncate text-lg font-semibold">{title}</h1>}
            {subtitle && (
              <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={`min-h-0 flex-1 ${padded ? 'p-4' : ''}`}>
        {children}
      </div>
    </div>
  )
}
