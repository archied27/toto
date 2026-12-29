export interface LibraryFolder {
  id: string
  name: string
  description: string
  pluginIds: string[]
}

export const pluginLibraryColors: Record<string, { accent: string; glow: string }> = {
  tasks: { accent: '#8B9EFF', glow: 'rgba(139, 158, 255, 0.28)' },
  habits: { accent: '#62D6A7', glow: 'rgba(98, 214, 167, 0.26)' },
  calendar: { accent: '#F3A66D', glow: 'rgba(243, 166, 109, 0.26)' },
  spotify: { accent: '#66D58A', glow: 'rgba(102, 213, 138, 0.26)' },
  media: { accent: '#A98BEF', glow: 'rgba(169, 139, 239, 0.26)' },
  weather: { accent: '#67C4D8', glow: 'rgba(103, 196, 216, 0.26)' },
  web: { accent: '#70A7F4', glow: 'rgba(112, 167, 244, 0.24)' },
}

export const libraryFolders: LibraryFolder[] = [
  {
    id: 'productivity',
    name: 'Productivity',
    description: 'Tasks, habits, and calendar',
    pluginIds: ['tasks', 'habits', 'calendar'],
  },
  {
    id: 'entertainment',
    name: 'Entertainment',
    description: 'Media and music',
    pluginIds: ['spotify', 'media'],
  },
  {
    id: 'environment',
    name: 'Environment',
    description: 'Weather and environmental information',
    pluginIds: ['weather'],
  },
]
