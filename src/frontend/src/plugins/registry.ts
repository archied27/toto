import type { ComponentType } from 'react'
import type { PluginManifest } from './types'
import { isValidStableId, normalizePluginManifest } from './contracts'

export interface FrontendPluginDefinition {
  manifest: PluginManifest
  page?: ComponentType
  widgets?: Record<string, ComponentType>
}

export type PluginRouteMetadata = {
  route: string
  defaultFolder?: string
}

export class FrontendPluginRegistry {
  private readonly definitions = new Map<string, FrontendPluginDefinition>()

  register(definition: FrontendPluginDefinition): void {
    const manifest = definition.manifest

    if (!isValidStableId('plugin', manifest.id)) {
      throw new Error(`Invalid plugin ID: ${manifest.id}`)
    }
    if (this.definitions.has(manifest.id)) {
      throw new Error(`Plugin "${manifest.id}" is already registered`)
    }

    normalizePluginManifest(manifest as unknown as Record<string, unknown>)

    const page = manifest.navigation?.enabled === false
      ? undefined
      : definition.page ?? manifest.page
    const widgets: Record<string, ComponentType> = {
      ...(definition.widgets ?? {}),
    }
    if (manifest.widgets.hero) widgets.hero = manifest.widgets.hero
    if (manifest.widgets.small) widgets.small = manifest.widgets.small
    if (manifest.widgets.wide) widgets.wide = manifest.widgets.wide
    if (manifest.widgets.companion) widgets.companion = manifest.widgets.companion

    this.definitions.set(manifest.id, {
      manifest,
      page,
      widgets: Object.fromEntries(
        Object.entries(widgets).filter((entry): entry is [string, ComponentType] => Boolean(entry[1]))
      ),
    })
  }

  get(id: string): FrontendPluginDefinition | undefined {
    return this.definitions.get(id)
  }

  getRequired(id: string): FrontendPluginDefinition {
    const definition = this.get(id)
    if (!definition) {
      throw new Error(`Unknown plugin: ${id}`)
    }
    return definition
  }

  list(): FrontendPluginDefinition[] {
    return Array.from(this.definitions.values())
  }

  listPlugins(): PluginManifest[] {
    return this.list().map((definition) => definition.manifest)
  }

  listNavigable(): FrontendPluginDefinition[] {
    return this.list().filter((definition) =>
      definition.manifest.navigation?.enabled !== false
      && definition.manifest.navigation?.route
      && definition.page
    )
  }

  getRouteMetadata(id: string): PluginRouteMetadata | undefined {
    const definition = this.get(id)
    const navigation = definition?.manifest.navigation
    if (!navigation?.enabled || !navigation.route) return undefined
    return {
      route: navigation.route,
      defaultFolder: navigation.defaultFolder,
    }
  }

  getWidgetMetadata(id: string): Record<string, ComponentType> {
    return this.get(id)?.widgets ?? {}
  }

  getPage(id: string): ComponentType | undefined {
    return this.get(id)?.page
  }
}

export const pluginRegistry = new FrontendPluginRegistry()
