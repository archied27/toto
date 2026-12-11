import { useEffect, useMemo, useState } from 'react'
import SwipeNavigator from './components/SwipeNavigator'
import DotsIndicator from './components/DotsIndicator'
import { WebSocketProvider } from './hooks/WebSocketContext'
import { NavigationProvider, useNavigation } from './hooks/NavigationContext'
import CommandBar from './components/CommandBar'
import AgentToolsPanel from './components/AgentToolsPanel'
import { usePages } from './hooks/usePages'
import { pageRegistry, type AppPage } from './hooks/pageRegistry'
import { type WidgetSlot, resolveSlot } from './dashboard/DashboardPage'
import { useDashboard } from './hooks/useDashboard'
import { useOrientation } from './hooks/useOrientation'
import CompanionMode from './dashboard/CompanionMode'

function AppInner({ pages }: { pages: AppPage[] }) {
  const { currentIndex, navigate } = useNavigation()
  const { slots } = useDashboard()
  const orientation = useOrientation()
  const [longSlot, setLongSlot] = useState<WidgetSlot | null>(null);

  useEffect(() => {
    const resolvedLongSlot = resolveSlot(slots.hero, "wide");
    setLongSlot(resolvedLongSlot);
  }, [slots]);

  const [isCommandBar, setIsCommandBar] = useState(false)
  const [isAgentTools, setIsAgentTools] = useState(false)

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('command') === '1') {
      setIsCommandBar(true)
    }
  }, [])

  useEffect(() => {
    if (!isCommandBar) return

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsCommandBar(false)
      }
    }

    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [isCommandBar])

  const pageIds = pages.map(page => page.id)

  const anyOverlayOpen = isCommandBar || isAgentTools
  const isLandscape = orientation === 'landscape'
  const isDashboardPage = pages[currentIndex]?.id === 'dashboard'

  // Tap: open CommandBar if nothing's open, otherwise close whatever IS open
  const handleTap = () => {
    if (isAgentTools) {
      setIsAgentTools(false)
      return
    }
    setIsCommandBar(prev => !prev)
  }

  // Swipe up: open AgentToolsPanel (closing CommandBar if it was open)
  const handleSwipeUp = () => {
    if (isAgentTools) return // already open, nothing to do
    setIsCommandBar(false)
    setIsAgentTools(true)
  }

  return (
    <div className="dark flex h-full min-h-0 flex-col overflow-hidden bg-background">
      {isCommandBar && (
        <CommandBar onClose={() => setIsCommandBar(false)} longComponent={longSlot?.component} />
      )}
      {isAgentTools && (
        <AgentToolsPanel onClose={() => setIsAgentTools(false)} open={isAgentTools} />
      )}
      <div
        className={`min-h-0 flex-1 transition-[filter] duration-300 ease-in-out
        ${isDashboardPage && !isLandscape ? 'pb-12' : ''}
        ${anyOverlayOpen ? 'blur-sm brightness-50 pointer-events-none select-none' : ''}`}
      >
        {isLandscape ? (
          <CompanionMode />
        ) : (
          <SwipeNavigator
            pages={pages}
            currentIndex={currentIndex}
            onPageChange={(index) => navigate(pageIds[index])}
          />
        )}
      </div>
      {!isLandscape && (
        <DotsIndicator
          currentIndex={currentIndex}
          total={pages.length}
          isCommandBar={anyOverlayOpen}
          onClick={handleTap}
          onSwipeUp={handleSwipeUp}
        />
      )}
    </div>
  )
}

function AppContent() {
  const { pages: backendPages } = usePages()

  const pages: AppPage[] = useMemo(
    () =>
      backendPages
        .map(page => ({
          id: page.id,
          component: pageRegistry[page.id],
        }))
        .filter((page): page is AppPage => page.component !== undefined),
    [backendPages]
  )

  const pageIds = pages.map(page => page.id)

  return (
    <NavigationProvider pageIds={pageIds}>
      <AppInner pages={pages} />
    </NavigationProvider>
  )
}

function App() {
  return (
    <div className="dark flex h-dvh min-h-0 flex-col overflow-hidden bg-background pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <WebSocketProvider url={`wss://${window.location.host}/ws`}>
        <AppContent />
      </WebSocketProvider>
    </div>
  )
}

export default App