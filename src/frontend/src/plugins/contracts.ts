export const PLUGIN_MANIFEST_VERSION = '1'

export interface PluginNavigationMetadata {
  enabled: boolean
  route?: string
  defaultFolder?: string
}

export interface PluginDashboardMetadata {
  enabled: boolean
  widgetIds?: string[]
  companionEnabled?: boolean
}

export type StableIdKind =
  | 'plugin'
  | 'capability'
  | 'widget'
  | 'event'
  | 'folder'
  | 'apiResource'

const STABLE_ID_PATTERNS: Record<StableIdKind, RegExp> = {
  plugin: /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/,
  capability: /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\.[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/,
  widget: /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\.[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/,
  event: /^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*\.[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/,
  folder: /^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/,
  apiResource: /^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*(?:\/[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*)*$/,
}

export function isValidStableId(kind: StableIdKind, id: string): boolean {
  return STABLE_ID_PATTERNS[kind].test(id)
}

export interface PluginManifestContract {
  id: string
  name: string
  description: string
  version: string
  navigation?: PluginNavigationMetadata
  dashboard?: PluginDashboardMetadata
  capabilities?: string[]
}

export function normalizePluginManifest(
  manifest: Record<string, unknown>,
): PluginManifestContract {
  if (typeof manifest.id !== 'string' || !isValidStableId('plugin', manifest.id)) {
    throw new Error(`Invalid plugin ID: ${String(manifest.id)}`)
  }

  const name = manifest.name ?? manifest.label
  if (typeof name !== 'string' || name.trim().length === 0) {
    throw new Error(`Plugin "${manifest.id}" requires a name`)
  }

  const version = typeof manifest.version === 'string'
    ? manifest.version
    : PLUGIN_MANIFEST_VERSION
  const major = version.split('.')[0]
  if (major !== PLUGIN_MANIFEST_VERSION) {
    throw new Error(
      `Unsupported plugin manifest version "${version}" for plugin "${manifest.id}"`,
    )
  }

  const description = typeof manifest.description === 'string'
    ? manifest.description
    : ''

  const navigation = manifest.navigation as PluginNavigationMetadata | undefined
  const dashboard = manifest.dashboard as PluginDashboardMetadata | undefined
  const capabilities = Array.isArray(manifest.capabilities)
    ? manifest.capabilities.filter((value): value is string => typeof value === 'string')
    : undefined

  for (const capabilityId of capabilities ?? []) {
    if (!isValidStableId('capability', capabilityId)) {
      throw new Error(`Invalid capability ID: ${capabilityId}`)
    }
  }
  for (const widgetId of dashboard?.widgetIds ?? []) {
    if (!isValidStableId('widget', widgetId)) {
      throw new Error(`Invalid widget ID: ${widgetId}`)
    }
  }
  if (navigation?.defaultFolder && !/^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/.test(navigation.defaultFolder)) {
    throw new Error(`Invalid folder ID: ${navigation.defaultFolder}`)
  }

  return {
    id: manifest.id,
    name,
    description,
    version,
    navigation,
    dashboard,
    capabilities,
  }
}
