import type { ReactNode } from 'react'
import BottomNavigation, { type TopLevelDestination } from './BottomNavigation'

interface AppShellProps {
  activeDestination: TopLevelDestination
  onDestinationChange: (destination: TopLevelDestination) => void
  children: ReactNode
}

export default function AppShell({
  activeDestination,
  onDestinationChange,
  children,
}: AppShellProps) {
  return (
    <div className="dark flex h-full min-h-0 flex-col overflow-hidden bg-background">
      <main
        id="main-content"
        className="min-h-0 flex-1 overflow-hidden pb-[4.25rem]"
      >
        {children}
      </main>
      <BottomNavigation
        activeDestination={activeDestination}
        onDestinationChange={onDestinationChange}
      />
    </div>
  )
}
