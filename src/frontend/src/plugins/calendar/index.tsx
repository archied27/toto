import { CalendarDays } from "lucide-react";
import type { PluginManifest } from "../types";
import CalendarPage, { CalendarHero, CalendarLong, CalendarSmall } from "./CalendarPage";

export default {
    id: "calendar",
    name: "Calendar",
    description: "View, sync, and manage calendar events.",
    version: "1",
    label: "Calendar",
    icon: CalendarDays,
    page: CalendarPage,
    navigation: { enabled: true, route: 'calendar', defaultFolder: 'productivity' },
    dashboard: {
        enabled: true,
        widgetIds: ['calendar.hero', 'calendar.small', 'calendar.wide', 'calendar.companion'],
        companionEnabled: true,
    },
    capabilities: [
        'calendar.list_events',
        'calendar.create_event',
        'calendar.update_event',
        'calendar.delete_event',
    ],
    widgets: {
        hero: CalendarHero,
        small: CalendarSmall,
        wide: CalendarLong,
        companion: CalendarSmall,
    },
    commandRenderers: {
        show_calendar: () => null,
    },
} satisfies PluginManifest;