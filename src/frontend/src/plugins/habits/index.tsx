import { CalendarCheck2 } from "lucide-react";
import { useEffect } from "react";
import type { PluginManifest } from "../types";
import { useNavigation } from "@/hooks/NavigationContext";
import HabitsPage, { HabitsHero, HabitsLong, HabitsSmall } from "./HabitsPage";

function ShowHabitsCommandResult() {
    const { navigate } = useNavigation();
    useEffect(() => {
        navigate("habits");
    }, [navigate]);
    return null;
}

export default {
    id: "habits",
    name: "Habits",
    description: "Build recurring habits and review streaks and completion history.",
    version: "1",
    label: "Habits",
    icon: CalendarCheck2,
    page: HabitsPage,
    navigation: { enabled: true, route: 'habits', defaultFolder: 'productivity' },
    dashboard: {
        enabled: true,
        widgetIds: ['habits.hero', 'habits.small', 'habits.wide', 'habits.companion'],
        companionEnabled: true,
    },
    capabilities: [
        'habits.create_habit',
        'habits.complete_habit',
        'habits.undo_habit',
        'habits.review_habits',
        'habits.manage_habit',
    ],
    widgets: {
        hero: HabitsHero,
        small: HabitsSmall,
        wide: HabitsLong,
        companion: HabitsHero,
    },
    commandRenderers: {
        show_habits: ShowHabitsCommandResult,
    },
} satisfies PluginManifest;