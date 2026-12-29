import { MediaPage } from "./MediaPage";
import { ClapperboardIcon } from "lucide-react";
import { CurrentlyPlayingCompanion } from "./components/CurrentlyPlayingCompanion";
import { MediaWideWidget } from "./components/MediaWideWidget";

export default {
    id: 'media',
    name: 'Media',
    description: 'Search, play, and track movies and series.',
    version: '1',
    label: 'Media',
    icon: ClapperboardIcon,
    page: MediaPage,
    navigation: { enabled: true, route: 'media', defaultFolder: 'entertainment' },
    dashboard: {
        enabled: true,
        widgetIds: ['media.hero', 'media.wide', 'media.companion'],
        companionEnabled: true,
    },
    capabilities: [
        'media.search',
        'media.play',
        'media.stream',
        'media.now_playing',
    ],
    widgets: {
        hero: CurrentlyPlayingCompanion,
        small: null,
        wide: MediaWideWidget,
        companion: CurrentlyPlayingCompanion
    },
    commandRenderers: {}
}