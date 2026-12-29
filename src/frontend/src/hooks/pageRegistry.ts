import DashboardPage from "@/dashboard/DashboardPage";
import { pluginRegistry } from "@/plugins";

export interface AppPage {
  id: string;
  component: React.ComponentType;
}

export const pageRegistry: Record<string, React.ComponentType> = {
  dashboard: DashboardPage,
  ...Object.fromEntries(
    pluginRegistry.listNavigable()
      .map(definition => [definition.manifest.id, definition.page])
      .filter((entry): entry is [string, React.ComponentType] => Boolean(entry[1]))
  ),
};