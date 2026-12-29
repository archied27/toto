import { Music2 } from "lucide-react";
import type { PluginManifest } from "../types";
import { SpotifyHeroWidget, SpotifyWidget, SpotifyWideWidget } from "./SpotifyPage";
import { SpotifyHeroInspiredPage } from "./SpotifyHeroInspiredPage";

export default {
    id: "spotify",
    name: "Spotify",
    description: "Control playback and explore your Spotify library.",
    version: "1",
    label: "Spotify",
    icon: Music2,
    page: SpotifyHeroInspiredPage,
    navigation: { enabled: true, route: 'spotify', defaultFolder: 'entertainment' },
    dashboard: {
        enabled: true,
        widgetIds: ['spotify.hero', 'spotify.small', 'spotify.wide', 'spotify.companion'],
        companionEnabled: true,
    },
    capabilities: [
        'spotify.now_playing',
        'spotify.playback',
    ],
    widgets: {
        hero: SpotifyHeroWidget,
        small: SpotifyWidget,
        wide: SpotifyWideWidget,
        companion: SpotifyHeroWidget,
    },
} satisfies PluginManifest;