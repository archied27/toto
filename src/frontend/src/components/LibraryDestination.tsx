import { useEffect, useMemo, useState, type ComponentType, type CSSProperties } from 'react'
import {
  ChevronRight,
  Clock3,
  Folder,
  Search,
  Star,
} from 'lucide-react'
import PageShell from './PageShell'
import { pluginRegistry } from '@/plugins'
import { libraryFolders, pluginLibraryColors } from '@/plugins/libraryConfig'

interface LibraryDestinationProps {
  activePluginId?: string
  activePlugin?: ComponentType
  onOpenPlugin: (pluginId: string) => void
  onClosePlugin: () => void
}

const FAVOURITES_KEY = 'toto.library.favourites'
const RECENTS_KEY = 'toto.library.recents'

function readStringArray(key: string): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string')
      : []
  } catch {
    return []
  }
}

export default function LibraryDestination({
  activePluginId,
  activePlugin: ActivePlugin,
  onOpenPlugin,
  onClosePlugin,
}: LibraryDestinationProps) {
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [favourites, setFavourites] = useState<string[]>(() => readStringArray(FAVOURITES_KEY))
  const [recents, setRecents] = useState<string[]>(() => readStringArray(RECENTS_KEY))

  useEffect(() => {
    if (!activePluginId) return
    setRecents((current) => {
      const next = [activePluginId, ...current.filter((id) => id !== activePluginId)].slice(0, 6)
      localStorage.setItem(RECENTS_KEY, JSON.stringify(next))
      return next
    })
  }, [activePluginId])

  const navigablePlugins = useMemo(
    () => pluginRegistry.listNavigable(),
    [],
  )

  const pluginById = useMemo(
    () => new Map(navigablePlugins.map((definition) => [definition.manifest.id, definition])),
    [navigablePlugins],
  )

  const selectedFolder = libraryFolders.find((folder) => folder.id === selectedFolderId)

  const toggleFavourite = (pluginId: string) => {
    setFavourites((current) => {
      const next = current.includes(pluginId)
        ? current.filter((id) => id !== pluginId)
        : [pluginId, ...current]
      localStorage.setItem(FAVOURITES_KEY, JSON.stringify(next))
      return next
    })
  }

  const openPlugin = (pluginId: string) => {
    onOpenPlugin(pluginId)
  }

  if (activePluginId) {
    const definition = pluginById.get(activePluginId)
    const title = definition?.manifest.name ?? definition?.manifest.label ?? activePluginId
    return (
      <PageShell
        title={title}
        subtitle="Library"
        onBack={onClosePlugin}
      >
        {ActivePlugin
          ? <ActivePlugin />
          : (
              <div className="flex h-full items-center justify-center p-6 text-center">
                <div>
                  <p className="font-semibold">Plugin page unavailable</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    This plugin has no registered frontend page.
                  </p>
                </div>
              </div>
            )}
      </PageShell>
    )
  }

  const searchText = search.trim().toLowerCase()
  const searchResults = searchText
    ? navigablePlugins.filter(({ manifest }) =>
        `${manifest.name ?? manifest.label} ${manifest.description}`
          .toLowerCase()
          .includes(searchText)
      )
    : []

  const favouriteDefinitions = favourites
    .map((id) => pluginById.get(id))
    .filter((definition) => definition !== undefined)
  const recentDefinitions = recents
    .map((id) => pluginById.get(id))
    .filter((definition) => definition !== undefined)

  type PluginDefinition = NonNullable<ReturnType<typeof pluginById.get>>

  const renderPluginCard = (definition: PluginDefinition) => {
    const { manifest } = definition
    const Icon = manifest.icon
    const isFavourite = favourites.includes(manifest.id)
    const theme = pluginLibraryColors[manifest.id] ?? {
      accent: '#9AA5B1',
      glow: 'rgba(154, 165, 177, 0.22)',
    }
    return (
      <div
        key={manifest.id}
        className="group relative aspect-square overflow-hidden rounded-[1.75rem] border border-white/10 shadow-[0_16px_40px_-28px_var(--plugin-glow)] backdrop-blur-xl transition-transform duration-200 hover:-translate-y-0.5"
        style={{
          '--plugin-glow': theme.glow,
          background: `linear-gradient(145deg, ${theme.glow}, rgba(255,255,255,0.035) 58%, rgba(255,255,255,0.015)), linear-gradient(145deg, ${theme.accent}18, transparent 70%)`,
        } as CSSProperties}
      >
        <button
          type="button"
          onClick={() => openPlugin(manifest.id)}
          aria-label={`Open ${manifest.name ?? manifest.label}`}
          className="absolute inset-0 p-4 text-left"
        >
          <div
            className="absolute inset-x-0 bottom-0 h-2/3 opacity-60 blur-2xl"
            style={{ background: `radial-gradient(circle at 50% 100%, ${theme.glow}, transparent 68%)` }}
          />
          <div className="relative flex h-full flex-col">
            <span
              className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-white/10 shadow-sm"
              style={{ background: `${theme.accent}22`, color: theme.accent }}
            >
              <Icon className="size-6" />
            </span>
            <div className="mt-auto">
              <span className="block text-base font-semibold text-white">{manifest.name ?? manifest.label}</span>
              <span className="mt-1 block line-clamp-2 text-xs leading-4 text-white/55">
                {manifest.description}
              </span>
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => toggleFavourite(manifest.id)}
          aria-label={isFavourite ? `Remove ${manifest.name ?? manifest.label} from favourites` : `Add ${manifest.name ?? manifest.label} to favourites`}
          className={`absolute right-3 top-3 z-10 flex size-9 items-center justify-center rounded-full border border-white/10 backdrop-blur-md ${
            isFavourite ? 'text-white' : 'text-white/55'
          }`}
          style={{ background: isFavourite ? `${theme.accent}55` : 'rgba(255,255,255,0.06)' }}
        >
          <Star className="size-4" fill={isFavourite ? 'currentColor' : 'none'} />
        </button>
      </div>
    )
  }

  const renderPluginGrid = (definitions: PluginDefinition[]) => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {definitions.map(renderPluginCard)}
    </div>
  )

  return (
    <PageShell
      title={selectedFolder ? selectedFolder.name : 'Library'}
      subtitle={selectedFolder ? selectedFolder.description : 'Your plugin pages and applications'}
      onBack={selectedFolder ? () => setSelectedFolderId(null) : undefined}
      padded
    >
      <div className="h-full overflow-y-auto">
        <div className="mx-auto flex max-w-xl flex-col gap-5">
          <label className="flex min-h-11 items-center gap-2 rounded-xl border border-border/70 bg-card px-3">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <span className="sr-only">Search Library</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search Library"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
          </label>

          {searchText ? (
            <section>
              <h2 className="mb-3 text-sm font-semibold">Search results</h2>
              {searchResults.length > 0 ? (
                renderPluginGrid(searchResults)
              ) : (
                <p className="rounded-2xl border border-border/70 bg-card p-5 text-sm text-muted-foreground">
                  No plugins match "{search}".
                </p>
              )}
            </section>
          ) : selectedFolder ? (
            <section>
              <h2 className="mb-3 text-sm font-semibold">Plugins</h2>
              {selectedFolder.pluginIds.some((id) => pluginById.has(id)) ? (
                renderPluginGrid(
                  selectedFolder.pluginIds
                    .map((id) => pluginById.get(id))
                    .filter((definition): definition is PluginDefinition => definition !== undefined),
                )
              ) : (
                <p className="rounded-2xl border border-border/70 bg-card p-5 text-sm text-muted-foreground">
                  This folder is empty.
                </p>
              )}
            </section>
          ) : (
            <>
              {favouriteDefinitions.length > 0 && (
                <section>
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                    <Star className="size-4 text-primary" />
                    Favourites
                  </h2>
                  {renderPluginGrid(favouriteDefinitions)}
                </section>
              )}

              {recentDefinitions.length > 0 && (
                <section>
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                    <Clock3 className="size-4 text-primary" />
                    Recently opened
                  </h2>
                  {renderPluginGrid(recentDefinitions)}
                </section>
              )}

              <section>
                <h2 className="mb-3 text-sm font-semibold">Folders</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {libraryFolders.map((folder) => {
                    const count = folder.pluginIds.filter((id) => pluginById.has(id)).length
                    return (
                      <button
                        key={folder.id}
                        type="button"
                        onClick={() => setSelectedFolderId(folder.id)}
                        className="flex min-h-24 items-center gap-3 rounded-2xl border border-border/70 bg-card p-4 text-left"
                      >
                        <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-primary">
                          <Folder className="size-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{folder.name}</span>
                          <span className="block text-xs text-muted-foreground">
                            {count} {count === 1 ? 'plugin' : 'plugins'}
                          </span>
                        </span>
                        <ChevronRight className="size-4 text-muted-foreground" />
                      </button>
                    )
                  })}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </PageShell>
  )
}
