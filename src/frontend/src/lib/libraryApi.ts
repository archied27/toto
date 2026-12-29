import { apiFetch } from '@/hooks/api'

export interface LibraryFolderRecord {
  id: string
  name: string
  icon: string
  position: number
  plugin_count: number
}

export interface LibraryPlacement {
  folder_id: string
  plugin_id: string
  position: number
  available: boolean
}

export interface LibraryPluginPreference {
  plugin_id: string
  is_favourite: boolean
  recently_opened_at: string | null
}

export const libraryApi = {
  async listFolders(): Promise<LibraryFolderRecord[]> {
    const result = await apiFetch<{ folders: LibraryFolderRecord[] }>('/library/folders')
    return result.folders
  },

  async listFolderPlugins(folderId: string): Promise<LibraryPlacement[]> {
    const result = await apiFetch<{ plugins: LibraryPlacement[] }>(
      `/library/folders/${encodeURIComponent(folderId)}/plugins`,
    )
    return result.plugins
  },

  async listPreferences(): Promise<LibraryPluginPreference[]> {
    const result = await apiFetch<{ preferences: LibraryPluginPreference[] }>(
      '/library/preferences',
    )
    return result.preferences
  },

  updateFolder(folderId: string, updates: { name?: string; icon?: string }) {
    return apiFetch<LibraryFolderRecord>(
      `/library/folders/${encodeURIComponent(folderId)}`,
      { method: 'PATCH', body: JSON.stringify(updates) },
    )
  },

  reorderFolders(folderIds: string[]) {
    return apiFetch<{ folders: LibraryFolderRecord[] }>('/library/folders/reorder', {
      method: 'PUT',
      body: JSON.stringify({ folder_ids: folderIds }),
    })
  },

  addPlacement(folderId: string, pluginId: string) {
    return apiFetch<LibraryPlacement>('/library/plugin-placements', {
      method: 'POST',
      body: JSON.stringify({ folder_id: folderId, plugin_id: pluginId }),
    })
  },

  removePlacement(folderId: string, pluginId: string) {
    return apiFetch<{ ok: boolean }>(
      `/library/plugin-placements/${encodeURIComponent(folderId)}/${encodeURIComponent(pluginId)}`,
      { method: 'DELETE' },
    )
  },

  reorderPlacements(folderId: string, pluginIds: string[]) {
    return apiFetch<{ plugins: LibraryPlacement[] }>('/library/plugin-placements/reorder', {
      method: 'PUT',
      body: JSON.stringify({ folder_id: folderId, plugin_ids: pluginIds }),
    })
  },

  updateFavourite(pluginId: string, isFavourite: boolean) {
    return apiFetch<LibraryPluginPreference>(
      `/library/plugins/${encodeURIComponent(pluginId)}/preference`,
      {
        method: 'PUT',
        body: JSON.stringify({ is_favourite: isFavourite }),
      },
    )
  },

  markRecent(pluginId: string) {
    return apiFetch<LibraryPluginPreference>(
      `/library/plugins/${encodeURIComponent(pluginId)}/recent`,
      { method: 'PUT' },
    )
  },
}
