import { useEffect, useMemo, useState } from 'react'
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
import PluginPageUnavailable from './components/PluginPageUnavailable'
import AppShell from './components/AppShell'
import type { TopLevelDestination } from './components/BottomNavigation'
import PlanDestination from './components/PlanDestination'
import LibraryDestination from './components/LibraryDestination'
import TotoDestination from './components/TotoDestination'
import PageShell from './components/PageShell'

const DESTINATION_STORAGE_KEY = 'toto.top-level-destination'

function readDestination(): TopLevelDestination {
  const hashDestination = window.location.hash.replace(/^#/, '')
  if (hashDestination.startsWith('library/')) {
    return 'library'
  }
  if (['home', 'plan', 'library', 'toto'].includes(hashDestination)) {
    return hashDestination as TopLevelDestination
  }
  const stored = sessionStorage.getItem(DESTINATION_STORAGE_KEY)
  return stored && ['home', 'plan', 'library', 'toto'].includes(stored)
    ? stored as TopLevelDestination
    : 'home'
}

function AppInner({ pages }: { pages: AppPage[] }) {
  useNavigation()
  const { slots } = useDashboard()
  const orientation = useOrientation()
  const [longSlot, setLongSlot] = useState<WidgetSlot | null>(null);
  const [destination, setDestination] = useState<TopLevelDestination>(readDestination)
  const [activeLibraryPluginId, setActiveLibraryPluginId] = useState<string | undefined>(
    () => {
      const hash = window.location.hash.replace(/^#/, '')
      return hash.startsWith('library/')
        ? hash.slice('library/'.length)
        : undefined
    },
  )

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
    const handleHashChange = () => {
      const hash = window.location.hash.replace(/^#/, '')
      setDestination(readDestination())
      setActiveLibraryPluginId(
        hash.startsWith('library/') ? hash.slice('library/'.length) : undefined,
      )
    }
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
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

  const homePage = useMemo(
    () => pages.find(page => page.id === 'dashboard'),
    [pages],
  )
  const HomeComponent = homePage?.component

  const anyOverlayOpen = isCommandBar || isAgentTools
  const isLandscape = orientation === 'landscape'
  const handleDestinationChange = (next: TopLevelDestination) => {
    if (next !== 'library') setActiveLibraryPluginId(undefined)
    setDestination(next)
    sessionStorage.setItem(DESTINATION_STORAGE_KEY, next)
    window.history.replaceState(null, '', `#${next}`)
  }

  const openLibraryPlugin = (pluginId: string) => {
    setDestination('library')
    setActiveLibraryPluginId(pluginId)
    sessionStorage.setItem(DESTINATION_STORAGE_KEY, 'library')
    window.history.replaceState(null, '', `#library/${pluginId}`)
  }

  const closeLibraryPlugin = () => {
    setActiveLibraryPluginId(undefined)
    window.history.replaceState(null, '', '#library')
  }

  const openAgentTools = () => {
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
      <div className={`min-h-0 flex-1 transition-[filter] duration-300 ease-in-out ${anyOverlayOpen ? 'blur-sm brightness-50 pointer-events-none select-none' : ''}`}>
        {isLandscape ? (
          <CompanionMode />
        ) : (
          <AppShell
            activeDestination={destination}
            onDestinationChange={handleDestinationChange}
          >
            {destination === 'home' && (
              <PageShell>
                {HomeComponent ? <HomeComponent /> : <PluginPageUnavailable />}
              </PageShell>
            )}
            {destination === 'plan' && <PlanDestination />}
            {destination === 'library' && (
              <LibraryDestination
                activePluginId={activeLibraryPluginId}
                activePlugin={
                  activeLibraryPluginId
                    ? pages.find(page => page.id === activeLibraryPluginId)?.component
                    : undefined
                }
                onOpenPlugin={openLibraryPlugin}
                onClosePlugin={closeLibraryPlugin}
              />
            )}
            {destination === 'toto' && (
              <TotoDestination
                onOpenTools={openAgentTools}
                onNavigate={openLibraryPlugin}
              />
            )}
          </AppShell>
        )}
      </div>
    </div>
  )
}

function unavailablePluginPage(pluginId: string) {
  return function UnavailablePluginPage() {
    return <PluginPageUnavailable pluginId={pluginId} />
  }
}

function AppContent() {
  const { pages: backendPages } = usePages()

  const pages: AppPage[] = useMemo(
    () =>
      backendPages
        .map(page => ({
          id: page.id,
          component: pageRegistry[page.id] ?? unavailablePluginPage(page.id),
        }))
        .filter((page): page is AppPage => page.component !== undefined),
    [backendPages]
  )
  const pageIds = useMemo(
    () => pages.filter(page => page.id !== 'dashboard').map(page => page.id),
    [pages],
  )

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