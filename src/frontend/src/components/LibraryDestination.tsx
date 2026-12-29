import { useCallback, useEffect, useMemo, useState, type ComponentType, type CSSProperties } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Check,
  Clock3,
  Folder,
  Pencil,
  Plus,
  Search,
  Star,
  X,
} from 'lucide-react'
import PageShell from './PageShell'
import { pluginRegistry } from '@/plugins'
import { pluginLibraryColors } from '@/plugins/libraryConfig'
import { libraryApi, type LibraryFolderRecord, type LibraryPlacement, type LibraryPluginPreference } from '@/lib/libraryApi'

interface LibraryDestinationProps {
  activePluginId?: string
  activePlugin?: ComponentType
  onOpenPlugin: (pluginId: string) => void
  onClosePlugin: () => void
}

const EDIT_BUTTON = 'flex items-center justify-center rounded-md bg-white/10 font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-30'

export default function LibraryDestination({
  activePluginId,
  activePlugin: ActivePlugin,
  onOpenPlugin,
  onClosePlugin,
}: LibraryDestinationProps) {
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [folders, setFolders] = useState<LibraryFolderRecord[]>([])
  const [placements, setPlacements] = useState<Record<string, LibraryPlacement[]>>({})
  const [preferences, setPreferences] = useState<LibraryPluginPreference[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null)
  const [editingFolderName, setEditingFolderName] = useState('')
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false)
  const [isEditMode, setIsEditMode] = useState(false)

  const loadLibrary = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [folderRecords, preferenceRecords] = await Promise.all([
        libraryApi.listFolders(),
        libraryApi.listPreferences(),
      ])
      const placementEntries = await Promise.all(
        folderRecords.map(async (folder) => [
          folder.id,
          await libraryApi.listFolderPlugins(folder.id),
        ] as const),
      )
      setFolders(folderRecords)
      setPreferences(preferenceRecords)
      setPlacements(Object.fromEntries(placementEntries))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load the Library.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadLibrary()
  }, [loadLibrary])

  const navigablePlugins = useMemo(() => pluginRegistry.listNavigable(), [])
  const pluginById = useMemo(
    () => new Map(navigablePlugins.map((definition) => [definition.manifest.id, definition])),
    [navigablePlugins],
  )
  const selectedFolder = folders.find((folder) => folder.id === selectedFolderId)
  const favouriteIds = preferences.filter((preference) => preference.is_favourite).map((preference) => preference.plugin_id)
  const recentIds = preferences
    .filter((preference) => preference.recently_opened_at)
    .sort((a, b) => (b.recently_opened_at ?? '').localeCompare(a.recently_opened_at ?? ''))
    .slice(0, 6)
    .map((preference) => preference.plugin_id)

  const showError = (reason: unknown) => {
    setError(reason instanceof Error ? reason.message : 'The Library change could not be saved.')
  }

  const saveRecent = useCallback(async (pluginId: string) => {
    try {
      const updated = await libraryApi.markRecent(pluginId)
      setPreferences((current) => [
        updated,
        ...current.filter((item) => item.plugin_id !== pluginId),
      ])
      setError(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save recently opened plugin.')
    }
  }, [])

  const updatePreference = async (pluginId: string, isFavourite: boolean) => {
    try {
      await libraryApi.updateFavourite(pluginId, isFavourite)
      setPreferences((current) => {
        const existing = current.find((item) => item.plugin_id === pluginId)
        const updated = {
          plugin_id: pluginId,
          is_favourite: isFavourite,
          recently_opened_at: existing?.recently_opened_at ?? null,
        }
        return existing
          ? current.map((item) => item.plugin_id === pluginId ? updated : item)
          : [...current, updated]
      })
      setError(null)
    } catch (reason) {
      showError(reason)
    }
  }

  useEffect(() => {
    if (!activePluginId) return
    void saveRecent(activePluginId)
  }, [activePluginId, saveRecent])

  const moveFolder = async (folderIndex: number, direction: -1 | 1) => {
    const targetIndex = folderIndex + direction
    if (targetIndex < 0 || targetIndex >= folders.length) return
    const reordered = [...folders]
    ;[reordered[folderIndex], reordered[targetIndex]] = [reordered[targetIndex], reordered[folderIndex]]
    try {
      const result = await libraryApi.reorderFolders(reordered.map((folder) => folder.id))
      setFolders(result.folders)
      setError(null)
    } catch (reason) {
      showError(reason)
    }
  }

  const movePlacement = async (folderId: string, index: number, direction: -1 | 1) => {
    const current = placements[folderId] ?? []
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= current.length) return
    const reordered = [...current]
    ;[reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]]
    try {
      const result = await libraryApi.reorderPlacements(folderId, reordered.map((item) => item.plugin_id))
      setPlacements((previous) => ({ ...previous, [folderId]: result.plugins }))
      setError(null)
    } catch (reason) {
      showError(reason)
    }
  }

  const renameFolder = async (folderId: string) => {
    try {
      const updated = await libraryApi.updateFolder(folderId, { name: editingFolderName })
      setFolders((current) => current.map((folder) => folder.id === folderId ? { ...folder, ...updated } : folder))
      setEditingFolderId(null)
      setError(null)
    } catch (reason) {
      showError(reason)
    }
  }

  const addPlacement = async (folderId: string, pluginId: string) => {
    setIsAddMenuOpen(false)
    try {
      await libraryApi.addPlacement(folderId, pluginId)
      const updated = await libraryApi.listFolderPlugins(folderId)
      setPlacements((current) => ({ ...current, [folderId]: updated }))
      setError(null)
    } catch (reason) {
      showError(reason)
    }
  }

  const removePlacement = async (folderId: string, pluginId: string) => {
    try {
      await libraryApi.removePlacement(folderId, pluginId)
      setPlacements((current) => ({
        ...current,
        [folderId]: (current[folderId] ?? []).filter((item) => item.plugin_id !== pluginId),
      }))
      setError(null)
    } catch (reason) {
      showError(reason)
    }
  }

  const toggleEditMode = () => {
    setIsEditMode((editing) => !editing)
    setEditingFolderId(null)
    setIsAddMenuOpen(false)
  }

  if (activePluginId) {
    const definition = pluginById.get(activePluginId)
    const title = definition?.manifest.name ?? definition?.manifest.label ?? activePluginId
    return (
      <PageShell title={title} subtitle="Library" onBack={onClosePlugin}>
        {error && (
          <div role="alert" className="flex items-center justify-between gap-3 border-b border-destructive/40 bg-destructive/5 p-3 text-sm">
            <span>{error}</span>
            <button type="button" onClick={() => void saveRecent(activePluginId)} className="shrink-0 font-medium underline">
              Retry
            </button>
          </div>
        )}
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
        `${manifest.name ?? manifest.label} ${manifest.description}`.toLowerCase().includes(searchText)
      )
    : []

  type PluginDefinition = NonNullable<ReturnType<typeof pluginById.get>>
  const renderPluginCard = (definition: PluginDefinition) => {
    const { manifest } = definition
    const Icon = manifest.icon
    const name = manifest.name ?? manifest.label
    const isFavourite = favouriteIds.includes(manifest.id)
    const accent = pluginLibraryColors[manifest.id]?.accent ?? '#9AA5B1'
    return (
      <div
        key={manifest.id}
        className={`relative aspect-square overflow-hidden rounded-xl bg-[color-mix(in_oklab,var(--plugin)_6%,transparent)] transition-colors duration-300 ease-out hover:bg-[color-mix(in_oklab,var(--plugin)_10%,transparent)] ${
          isEditMode ? 'grayscale opacity-50' : ''
        }`}
        style={{ '--plugin': `color-mix(in oklab, ${accent} 60%, #8b8d91)` } as CSSProperties}
      >
        <button
          type="button"
          onClick={() => onOpenPlugin(manifest.id)}
          aria-label={`Open ${name}`}
          className="absolute inset-0 flex flex-col rounded-xl p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[color-mix(in_oklab,var(--plugin)_10%,transparent)] text-[var(--plugin)]">
            <Icon className="size-5" />
          </span>
          <span className="mt-auto block text-sm font-medium text-foreground">{name}</span>
          <span className="mt-1 line-clamp-2 text-xs leading-4 text-muted-foreground">
            {manifest.description}
          </span>
        </button>
        <button
          type="button"
          onClick={() => void updatePreference(manifest.id, !isFavourite)}
          aria-label={isFavourite ? `Remove ${name} from favourites` : `Add ${name} to favourites`}
          className={`absolute right-2 top-2 z-10 flex size-9 items-center justify-center rounded-md outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring ${
            isFavourite ? 'text-foreground' : 'text-muted-foreground/60'
          }`}
        >
          <Star className="size-4" fill={isFavourite ? 'currentColor' : 'none'} />
        </button>
      </div>
    )
  }

  const renderPluginGrid = (definitions: PluginDefinition[]) => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{definitions.map(renderPluginCard)}</div>
  )

  const folderPlugins = selectedFolder ? placements[selectedFolder.id] ?? [] : []
  const folderPluginIds = new Set(folderPlugins.map((placement) => placement.plugin_id))
  const availableToAdd = navigablePlugins.filter(({ manifest }) => !folderPluginIds.has(manifest.id))
  const visibleFolderPlugins = isEditMode
    ? folderPlugins
    : folderPlugins.filter((placement) => placement.available && pluginById.has(placement.plugin_id))

  return (
    <PageShell
      title={selectedFolder ? selectedFolder.name : 'Library'}
      subtitle={selectedFolder ? 'Your plugins in this folder' : 'Your plugin pages and applications'}
      onBack={selectedFolder ? () => { setSelectedFolderId(null); setIsAddMenuOpen(false) } : undefined}
      actions={(
        <button
          type="button"
          aria-pressed={isEditMode}
          onClick={toggleEditMode}
          className={`h-9 gap-2 px-3 text-sm ${isEditMode ? EDIT_BUTTON : 'flex items-center rounded-md font-medium hover:bg-accent'}`}
        >
          {isEditMode ? <Check className="size-4" strokeWidth={2.75} /> : <Pencil className="size-4" />}
          {isEditMode ? 'Done' : 'Edit'}
        </button>
      )}
      padded
    >
      <div className="h-full overflow-y-auto">
        <div className="mx-auto flex max-w-xl flex-col gap-5">
          <label className={`flex min-h-11 items-center gap-2 rounded-xl border border-border/70 bg-card px-3 ${
            isEditMode ? 'grayscale opacity-50' : ''
          }`}>
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <span className="sr-only">Search Library</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search Library"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
          </label>

          {error && (
            <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm">
              <span>{error}</span>
              <button type="button" onClick={() => void loadLibrary()} className="shrink-0 font-medium underline">
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <p role="status" className="rounded-2xl border border-border/70 bg-card p-5 text-sm text-muted-foreground">
              Loading Library…
            </p>
          ) : searchText ? (
            <section>
              <h2 className={`mb-3 text-sm font-semibold ${isEditMode ? 'opacity-50' : ''}`}>Search results</h2>
              {searchResults.length > 0 ? renderPluginGrid(searchResults) : (
                <p className={`rounded-2xl border border-border/70 bg-card p-5 text-sm text-muted-foreground ${isEditMode ? 'grayscale opacity-50' : ''}`}>
                  No plugins match "{search}".
                </p>
              )}
            </section>
          ) : selectedFolder ? (
            <section>
              <div className="mb-3 flex min-h-9 items-center justify-between gap-2">
                <h2 className={`text-sm font-semibold ${isEditMode ? 'opacity-50' : ''}`}>Plugins</h2>
                {isEditMode && (
                  <div className="relative" onKeyDown={(event) => event.key === 'Escape' && setIsAddMenuOpen(false)}>
                    <button
                      type="button"
                      aria-expanded={isAddMenuOpen}
                      disabled={availableToAdd.length === 0}
                      onClick={() => setIsAddMenuOpen((open) => !open)}
                      className={`h-9 gap-1.5 px-3 text-sm ${EDIT_BUTTON}`}
                    >
                      <Plus className="size-4" strokeWidth={2.75} />
                      Add plugin
                    </button>
                    {isAddMenuOpen && (
                      <>
                        <div aria-hidden className="fixed inset-0 z-20" onClick={() => setIsAddMenuOpen(false)} />
                        <div className="absolute right-0 top-full z-30 mt-1 max-h-64 w-52 overflow-y-auto rounded-lg border border-border bg-card p-1 shadow-lg">
                          {availableToAdd.map(({ manifest }) => {
                            const Icon = manifest.icon
                            return (
                              <button
                                key={manifest.id}
                                type="button"
                                onClick={() => void addPlacement(selectedFolder.id, manifest.id)}
                                className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent"
                              >
                                <Icon className="size-4 shrink-0 text-muted-foreground" />
                                <span className="truncate">{manifest.name ?? manifest.label}</span>
                              </button>
                            )
                          })}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
              {visibleFolderPlugins.length > 0 ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {visibleFolderPlugins.map((placement) => {
                    const index = folderPlugins.findIndex((item) => item.plugin_id === placement.plugin_id)
                    const definition = pluginById.get(placement.plugin_id)
                    return definition && placement.available ? (
                      <div key={placement.plugin_id} className="relative">
                        {renderPluginCard(definition)}
                        {isEditMode && (
                          <div className="absolute bottom-2 right-2 z-10 flex gap-1">
                            <button
                              type="button"
                              aria-label={`Move ${definition.manifest.label} up`}
                              disabled={index === 0}
                              onClick={() => void movePlacement(selectedFolder.id, index, -1)}
                              className={`size-7 ${EDIT_BUTTON}`}
                            >
                              <ChevronDown className="size-4 rotate-180" strokeWidth={2.75} />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move ${definition.manifest.label} down`}
                              disabled={index === folderPlugins.length - 1}
                              onClick={() => void movePlacement(selectedFolder.id, index, 1)}
                              className={`size-7 ${EDIT_BUTTON}`}
                            >
                              <ChevronDown className="size-4" strokeWidth={2.75} />
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove ${definition.manifest.label} from folder`}
                              onClick={() => void removePlacement(selectedFolder.id, placement.plugin_id)}
                              className={`size-7 ${EDIT_BUTTON}`}
                            >
                              <X className="size-4" strokeWidth={2.75} />
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div key={placement.plugin_id} className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-border p-3 text-sm">
                        <span className={`text-muted-foreground ${isEditMode ? 'grayscale opacity-50' : ''}`}>Unavailable plugin: {placement.plugin_id}</span>
                        {isEditMode && (
                          <button
                            type="button"
                            onClick={() => void removePlacement(selectedFolder.id, placement.plugin_id)}
                            className={`px-2 py-1 text-xs ${EDIT_BUTTON}`}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className={`rounded-2xl border border-border/70 bg-card p-5 text-sm text-muted-foreground ${isEditMode ? 'grayscale opacity-50' : ''}`}>
                  {isEditMode ? 'This folder is empty. Add a plugin to get started.' : 'This folder is empty.'}
                </p>
              )}
            </section>
          ) : folders.length === 0 ? (
            <p className={`rounded-2xl border border-border/70 bg-card p-5 text-sm text-muted-foreground ${isEditMode ? 'grayscale opacity-50' : ''}`}>
              No Library folders yet.
            </p>
          ) : (
            <>
              {favouriteIds.some((id) => pluginById.has(id)) && (
                <section>
                  <h2 className={`mb-3 flex items-center gap-2 text-sm font-semibold ${isEditMode ? 'opacity-50' : ''}`}><Star className="size-4 text-primary" />Favourites</h2>
                  {renderPluginGrid(favouriteIds.map((id) => pluginById.get(id)).filter((item): item is PluginDefinition => item !== undefined))}
                </section>
              )}
              {recentIds.some((id) => pluginById.has(id)) && (
                <section>
                  <h2 className={`mb-3 flex items-center gap-2 text-sm font-semibold ${isEditMode ? 'opacity-50' : ''}`}><Clock3 className="size-4 text-primary" />Recently opened</h2>
                  {renderPluginGrid(recentIds.map((id) => pluginById.get(id)).filter((item): item is PluginDefinition => item !== undefined))}
                </section>
              )}
              <section>
                <h2 className={`mb-3 text-sm font-semibold ${isEditMode ? 'opacity-50' : ''}`}>Folders</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {folders.map((folder, index) => {
                    const folderPlacements = placements[folder.id] ?? []
                    const count = isEditMode
                      ? folderPlacements.length
                      : folderPlacements.filter((placement) =>
                          placement.available && pluginById.has(placement.plugin_id)
                        ).length
                    return (
                      <div key={folder.id} className="flex min-h-24 items-center gap-2 rounded-2xl border border-border/70 bg-card p-3">
                        <button
                          type="button"
                          onClick={() => setSelectedFolderId(folder.id)}
                          className={`flex min-w-0 flex-1 items-center gap-3 p-1 text-left ${
                            isEditMode ? 'grayscale opacity-50' : ''
                          }`}
                        >
                          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-primary"><Folder className="size-5" /></span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">{folder.name}</span>
                            <span className="block text-xs text-muted-foreground">{count} {count === 1 ? 'plugin' : 'plugins'}</span>
                          </span>
                          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                        </button>
                        {isEditMode && editingFolderId === folder.id ? (
                          <div className="flex flex-col gap-1">
                            <input
                              aria-label={`Folder name for ${folder.name}`}
                              value={editingFolderName}
                              onChange={(event) => setEditingFolderName(event.target.value)}
                              className="w-28 rounded border border-border bg-background px-2 py-1 text-xs"
                            />
                            <button type="button" onClick={() => void renameFolder(folder.id)} className={`px-2 py-1 text-xs ${EDIT_BUTTON}`}>Save</button>
                            <button type="button" onClick={() => setEditingFolderId(null)} className={`px-2 py-1 text-xs ${EDIT_BUTTON}`}>Cancel</button>
                          </div>
                        ) : isEditMode ? (
                          <div className="flex flex-col gap-1">
                            <button
                              type="button"
                              aria-label={`Rename ${folder.name}`}
                              onClick={() => { setEditingFolderId(folder.id); setEditingFolderName(folder.name) }}
                              className={`px-2 py-1 text-xs ${EDIT_BUTTON}`}
                            >
                              Rename
                            </button>
                            <div className="flex justify-center gap-1">
                              <button type="button" aria-label={`Move ${folder.name} up`} disabled={index === 0} onClick={() => void moveFolder(index, -1)} className={`size-7 ${EDIT_BUTTON}`}>
                                <ChevronDown className="size-4 rotate-180" strokeWidth={2.75} />
                              </button>
                              <button type="button" aria-label={`Move ${folder.name} down`} disabled={index === folders.length - 1} onClick={() => void moveFolder(index, 1)} className={`size-7 ${EDIT_BUTTON}`}>
                                <ChevronDown className="size-4" strokeWidth={2.75} />
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </div>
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