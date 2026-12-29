import { CalendarDays, CheckSquare, Repeat2 } from 'lucide-react'
import PageShell from './PageShell'

export default function PlanDestination() {
  return (
    <PageShell
      title="Plan"
      subtitle="Time, commitments, and recurring routines"
    >
      <div className="h-full overflow-y-auto p-4">
        <div className="mx-auto grid max-w-xl gap-3">
          {[
            { icon: CalendarDays, label: 'Calendar', description: 'Events and scheduled time' },
            { icon: CheckSquare, label: 'Tasks', description: 'Due dates and priorities' },
            { icon: Repeat2, label: 'Habits', description: 'Recurring routines and progress' },
          ].map(({ icon: Icon, label, description }) => (
            <div
              key={label}
              className="flex min-h-20 items-center gap-4 rounded-2xl border border-border/70 bg-card p-4"
            >
              <div className="flex size-11 items-center justify-center rounded-xl bg-accent text-primary">
                <Icon className="size-5" />
              </div>
              <div>
                <p className="font-semibold">{label}</p>
                <p className="text-sm text-muted-foreground">{description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </PageShell>
  )
}
