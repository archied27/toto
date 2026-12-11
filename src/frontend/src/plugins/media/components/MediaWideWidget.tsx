import { Film } from "lucide-react";
import { WidgetContainer } from "@/components/WidgetContainer";
import { useCurrentlyPlaying } from "../useCurrentlyPlaying";

const TMDB = "https://image.tmdb.org/t/p";

/** Compact now-playing strip, the media counterpart of SpotifyWideWidget. Renders nothing when idle. */
export function MediaWideWidget() {
  const { playing, title, posterPath } = useCurrentlyPlaying();

  if (!playing) return <WidgetContainer className="bg-card/60 p-0" children={undefined} />;

  const heading = title ?? `${playing.media_type} #${playing.tmdb_id}`;
  const label =
    playing.media_type === "series" && playing.season_number && playing.episode_number
      ? `Season ${playing.season_number}, Episode ${playing.episode_number}`
      : playing.media_type === "series"
        ? "Series"
        : "Movie";

  return (
    <WidgetContainer className="bg-card/60 p-0">
      <div className="flex h-full min-w-0 items-center gap-3 px-3 py-2">
        {posterPath ? (
          <img src={`${TMDB}/w154${posterPath}`} alt={`${heading} poster`} className="h-12 w-8 shrink-0 rounded object-cover" />
        ) : (
          <div className="flex h-12 w-8 shrink-0 items-center justify-center rounded bg-muted/70 text-muted-foreground">
            <Film className="size-4" />
          </div>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{heading}</p>
          <p className="truncate text-xs text-muted-foreground">{label}</p>
          {playing.agent_name && <p className="truncate text-[11px] text-muted-foreground/80">{playing.agent_name}</p>}
        </div>
      </div>
    </WidgetContainer>
  );
}