import { AlertCircle } from 'lucide-react'
import { Card } from '@/components/ui/card'

export default function PluginPageUnavailable({ pluginId }: { pluginId?: string }) {
  return (
    <div className="flex h-full w-full items-center justify-center p-6">
      <Card className="flex max-w-sm flex-col items-center gap-3 p-6 text-center">
        <AlertCircle className="size-8 text-muted-foreground" />
        <div>
          <p className="font-semibold">Plugin page unavailable</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {pluginId
              ? `The "${pluginId}" plugin has no registered frontend page.`
              : 'This plugin has no registered frontend page.'}
          </p>
        </div>
      </Card>
    </div>
  )
}
