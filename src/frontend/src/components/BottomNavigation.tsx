import {
  CalendarDays,
  House,
  Library,
  Sparkles,
} from 'lucide-react'

export type TopLevelDestination = 'home' | 'plan' | 'library' | 'toto'

const destinations: {
  id: TopLevelDestination
  label: string
  icon: typeof House
}[] = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'plan', label: 'Plan', icon: CalendarDays },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'toto', label: 'Toto', icon: Sparkles },
]

interface BottomNavigationProps {
  activeDestination: TopLevelDestination
  onDestinationChange: (destination: TopLevelDestination) => void
}

export default function BottomNavigation({
  activeDestination,
  onDestinationChange,
}: BottomNavigationProps) {
  return (
    <nav
      aria-label="Main navigation"
      className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-4 border-t border-border/70 bg-background/95 px-2 pt-2 backdrop-blur-xl"
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.5rem)' }}
    >
      {destinations.map(({ id, label, icon: Icon }) => {
        const active = activeDestination === id
        return (
          <button
            key={id}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => onDestinationChange(id)}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-xs transition-colors ${
              active
                ? 'text-primary'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Icon className="size-5" aria-hidden="true" />
            <span>{label}</span>
          </button>
        )
      })}
    </nav>
  )
}
