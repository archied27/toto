import { Wrench } from 'lucide-react'
import PageShell from './PageShell'
import CommandBar from './CommandBar'

interface TotoDestinationProps {
  onOpenTools: () => void
  onNavigate: (pageId: string, params?: Record<string, unknown>) => void
}

export default function TotoDestination({
  onOpenTools,
  onNavigate,
}: TotoDestinationProps) {
  return (
    <PageShell
      title="Toto"
      actions={
        <button
          type="button"
          onClick={onOpenTools}
          aria-label="Browse tools"
          className="flex size-10 items-center justify-center rounded-full border border-border/70 bg-card text-muted-foreground"
        >
          <Wrench className="size-5" />
        </button>
      }
    >
      <div className="relative h-full overflow-hidden">
        <CommandBar
          embedded
          onClose={() => undefined}
          onNavigate={onNavigate}
        />
      </div>
    </PageShell>
  )
}
