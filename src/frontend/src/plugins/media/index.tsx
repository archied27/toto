import { MediaPage } from "./MediaPage";
import { ClapperboardIcon } from "lucide-react";
import { CurrentlyPlayingCompanion } from "./components/CurrentlyPlayingCompanion";
import { MediaWideWidget } from "./components/MediaWideWidget";

export default {
    id: 'media',
    label: 'Media',
    icon: ClapperboardIcon,
    page: MediaPage,
    widgets: {
        hero: CurrentlyPlayingCompanion,
        small: null,
        wide: MediaWideWidget,
        companion: CurrentlyPlayingCompanion
    },
    commandRenderers: {}
}