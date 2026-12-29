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
      subtitle="Chat"
      actions={
        <button
          type="button"
          onClick={onOpenTools}
          aria-label="Browse tools"
          className="flex size-10 items-center justify-center rounded-full border border-violet-300/15 bg-violet-400/10 text-violet-300"
        >
          <Wrench className="size-5" />
        </button>
      }
    >
      <div className="relative h-full overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[radial-gradient(circle_at_top,_rgba(139,92,246,0.12),_transparent_68%)]" />
        <CommandBar
          embedded
          onClose={() => undefined}
          onNavigate={onNavigate}
        />
      </div>
    </PageShell>
  )
}
