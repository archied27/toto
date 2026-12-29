import type { ComponentType } from 'react'
import type { PluginDashboardMetadata, PluginNavigationMetadata } from './contracts'

export interface CommandResult {
  success: boolean
  action: string
  response: string
  data: Record<string, any>
}

export interface PluginManifest {
  id: string
  /** Target display-name field. `label` remains supported for compatibility. */
  name?: string
  /** @deprecated Use `name`. */
  label: string
  description: string
  version: string
  navigation?: PluginNavigationMetadata
  dashboard?: PluginDashboardMetadata
  capabilities?: string[]
  color?: string
  icon: ComponentType<{ className?: string }>
  page: ComponentType
  widgets: {
    hero: ComponentType | null
    small: ComponentType | null
    wide?: ComponentType | null
    companion?: ComponentType | null
  }

  commandRenderers?: Partial<Record<string, ComponentType<{ data: any }>>>;
}