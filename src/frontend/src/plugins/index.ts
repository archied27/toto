import type { PluginManifest } from "./types"
import weather from "./weather"
import tasks from "./tasks"
import media from "./media"
import web from "./web"
import habits from "./habits"
import calendar from "./calendar"
import spotify from "./spotify"
import { pluginRegistry } from "./registry"

const pluginManifests: PluginManifest[] = [
  tasks,
  weather,
  media,
  web,
  habits,
  calendar,
  spotify,
]

for (const manifest of pluginManifests) {
  pluginRegistry.register({ manifest })
}

export const plugins = pluginRegistry.listPlugins()
export { pluginRegistry }