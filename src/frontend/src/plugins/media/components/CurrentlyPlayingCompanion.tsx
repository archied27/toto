import { useEffect, useState } from "react";
import { apiFetch } from "@/hooks/api";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  FastForward,
  Film,
  Maximize,
  Monitor,
  Pause,
  Play,
  Rewind,
  SkipForward,
  TriangleAlert,
} from "lucide-react";

interface PlayingState {
  status: "playing" | "paused";
  title: string;
  media_type: "movie" | "series";
  position_seconds: number;
  duration_seconds: number;
  agent_id: string;
  agent_name: string;
  tmdb_id: number;
  season_number?: number;
  episode_number?: number;
}

const TMDB = "https://image.tmdb.org/t/p";

// Shared card shell: sizing is left to the parent (h-full, as before).
const shell =
  "relative isolate h-full gap-0 overflow-hidden rounded-2xl border border-border/60 py-0 shadow-sm";

// Quiet, translucent control surface that works on any poster colour.
const glass =
  "rounded-full bg-foreground/[0.08] text-foreground/80 backdrop-blur-md transition-all hover:bg-foreground/[0.14] hover:text-foreground active:scale-95 disabled:opacity-40";

const formatTime = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h > 0 ? m.toString().padStart(2, "0") : m.toString();
  const ss = sec.toString().padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};

export function CurrentlyPlayingCompanion({ className }: { className?: string }) {
  const [playing, setPlaying] = useState<PlayingState | null>(null);
  const [posterPath, setPosterPath] = useState<string | null>(null);
  const [mediaTitle, setMediaTitle] = useState<string | null>(null);
  const [controlling, setControlling] = useState(false);
  const [controlError, setControlError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPlaying = async () => {
      try {
        const result = await apiFetch<{ items: PlayingState[] }>("/media/playing", {
          method: "GET",
        });
        const items = result?.items || [];
        setPlaying(items.length > 0 ? items[0] : null);
      } catch (error) {
        console.error("Failed to fetch playing media", error);
        setPlaying(null);
      } finally {
        setLoading(false);
      }
    };

    fetchPlaying();
    const interval = setInterval(fetchPlaying, 5000); // Poll every 5 seconds

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setPosterPath(null);
    setMediaTitle(null);
    if (!playing) return;

    apiFetch<{ title?: string; poster_path?: string | null }>(
      `/media/items/${playing.media_type}/${playing.tmdb_id}`,
    )
      .then((details) => {
        if (!cancelled) {
          setPosterPath(details.poster_path ?? null);
          setMediaTitle(details.title ?? null);
        }
      })
      .catch(() => {
        if (!cancelled) setPosterPath(null);
      });

    return () => {
      cancelled = true;
    };
  }, [playing?.media_type, playing?.tmdb_id]);

  const togglePlayback = async () => {
    if (!playing) return;

    setControlling(true);
    setControlError(null);
    try {
      const response = await apiFetch<{ status: string; state?: PlayingState; message?: string }>(
        `/media/${encodeURIComponent(playing.agent_id)}/toggle_pause`,
        { method: "POST", body: JSON.stringify({}) },
      );
      if (response.status !== "success") {
        throw new Error(response.message || "Playback control failed");
      }
      setPlaying(
        response.state
          ? { ...playing, ...response.state }
          : { ...playing, status: playing.status === "playing" ? "paused" : "playing" },
      );
    } catch (error) {
      setControlError(error instanceof Error ? error.message : "Playback control failed");
    } finally {
      setControlling(false);
    }
  };

  const sendControl = async (action: string, payload: Record<string, number> = {}) => {
    if (!playing) return;
    setControlling(true);
    setControlError(null);
    try {
      const response = await apiFetch<{ status: string; message?: string }>(
        `/media/${encodeURIComponent(playing.agent_id)}/${action}`,
        { method: "POST", body: JSON.stringify(payload) },
      );
      if (response.status !== "success") throw new Error(response.message || "Playback control failed");
    } catch (error) {
      setControlError(error instanceof Error ? error.message : "Playback control failed");
    } finally {
      setControlling(false);
    }
  };

  const playNextEpisode = async () => {
    const current = playing;
    if (
      !current ||
      current.media_type !== "series" ||
      current.season_number == null ||
      current.episode_number == null
    )
      return;
    setControlling(true);
    setControlError(null);
    try {
      const response = await apiFetch<{ status: string; message?: string }>("/media/stream", {
        method: "POST",
        body: JSON.stringify({
          media_type: "series",
          tmdb_id: current.tmdb_id,
          season_number: current.season_number,
          episode_number: current.episode_number + 1,
          agent_id: current.agent_id,
        }),
      });
      if (response.status !== "success") throw new Error(response.message || "Could not open the next episode");
    } catch (error) {
      setControlError(error instanceof Error ? error.message : "Could not open the next episode");
    } finally {
      setControlling(false);
    }
  };

  if (loading) {
    return (
      <Card className={cn(shell, "bg-card/50", className)}>
        <CardContent className="flex h-full gap-4 p-4">
          <div className="aspect-[2/3] h-full shrink-0 animate-pulse rounded-xl bg-muted/60" />
          <div className="flex flex-1 flex-col gap-3 pt-1">
            <div className="h-3 w-20 animate-pulse rounded bg-muted/60" />
            <div className="h-6 w-4/5 animate-pulse rounded bg-muted/60" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-muted/60" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!playing) {
    return (
      <Card className={cn(shell, "bg-card/50", className)}>
        <CardContent className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center">
          <div className="flex size-10 items-center justify-center rounded-full bg-muted/60 text-muted-foreground">
            <Film className="size-5" />
          </div>
          <p className="text-sm font-medium text-foreground">Nothing playing</p>
          <p className="max-w-[16rem] text-xs text-muted-foreground">
            Start something on one of your devices and it will show up here.
          </p>
        </CardContent>
      </Card>
    );
  }

  const isPlaying = playing.status === "playing";
  const hasProgress =
    playing.position_seconds !== undefined &&
    playing.duration_seconds !== undefined &&
    playing.duration_seconds > 0;
  const progress = hasProgress
    ? Math.min((playing.position_seconds / playing.duration_seconds) * 100, 100)
    : 0;
  const remaining = hasProgress ? playing.duration_seconds - playing.position_seconds : 0;

  const isSeries = playing.media_type === "series";
  const episodeLabel =
    isSeries && playing.season_number && playing.episode_number
      ? `Season ${playing.season_number}, Episode ${playing.episode_number}`
      : isSeries
        ? "Series"
        : "Movie";
  const title = mediaTitle ?? playing.title ?? `${playing.media_type} #${playing.tmdb_id}`;

  return (
    <Card className={cn(shell, className)}>
      {/* Ambient backdrop: the poster, blurred and tinted so the card takes on its colour */}
      {posterPath && (
        <img
          src={`${TMDB}/w342${posterPath}`}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-2xl saturate-150"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-background/85 via-background/45 to-background/25" />

      <CardContent className="relative flex h-full flex-col gap-3 p-4">
        <div className="flex min-h-0 flex-1 gap-4">
          {/* Poster: the hero. Sized by card height, always 2:3 */}
          <div className="relative aspect-[2/3] h-full shrink-0">
            {posterPath ? (
              <img
                src={`${TMDB}/w500${posterPath}`}
                alt={title}
                className="h-full w-full rounded-xl object-cover object-top shadow-2xl shadow-black/40 ring-1 ring-foreground/10"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center rounded-xl bg-muted/70 text-muted-foreground ring-1 ring-foreground/10">
                <Film className="size-7" />
              </div>
            )}
          </div>

          {/* Info + controls */}
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <span className="relative flex size-1.5">
                  {isPlaying && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500/60 motion-reduce:animate-none" />
                  )}
                  <span
                    className={cn(
                      "relative inline-flex size-1.5 rounded-full",
                      isPlaying ? "bg-emerald-500" : "bg-muted-foreground/60",
                    )}
                  />
                </span>
                {isPlaying ? "Now playing" : "Paused"}
              </div>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Fullscreen"
                  title="Fullscreen"
                  disabled={controlling}
                  onClick={() => sendControl("fullscreen")}
                  className={cn(glass, "size-7")}
                >
                  <Maximize className="size-3.5" />
                </Button>
                {isSeries && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Next episode"
                    title="Next episode"
                    disabled={controlling}
                    onClick={playNextEpisode}
                    className={cn(glass, "size-7")}
                  >
                    <SkipForward className="size-3.5" />
                  </Button>
                )}
              </div>
            </div>

            <h3 className="mt-2.5 line-clamp-3 break-words text-[22px] font-semibold leading-[1.15] tracking-tight text-foreground">
              {title}
            </h3>
            <p className="mt-1 truncate text-[13px] text-muted-foreground">{episodeLabel}</p>

            <div className="mt-auto flex flex-col gap-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground/80">
                <Monitor className="size-3.5 shrink-0" />
                <span className="truncate">{playing.agent_name}</span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Seek backward 5 seconds"
                  title="Seek backward 5 seconds"
                  disabled={controlling}
                  onClick={() => sendControl("seek_by", { delta_seconds: -5 })}
                  className={cn(glass, "size-9")}
                >
                  <Rewind className="size-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  aria-label={isPlaying ? "Pause" : "Play"}
                  title={isPlaying ? "Pause" : "Play"}
                  disabled={controlling}
                  onClick={togglePlayback}
                  className="size-12 rounded-full bg-foreground text-background shadow-lg shadow-black/20 transition-all hover:bg-foreground/90 active:scale-95 disabled:opacity-60"
                >
                  {isPlaying ? (
                    <Pause className="size-5 fill-current" />
                  ) : (
                    <Play className="size-5 translate-x-px fill-current" />
                  )}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Seek forward 5 seconds"
                  title="Seek forward 5 seconds"
                  disabled={controlling}
                  onClick={() => sendControl("seek_by", { delta_seconds: 5 })}
                  className={cn(glass, "size-9")}
                >
                  <FastForward className="size-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>

        {hasProgress && (
          <div className="grid gap-1.5">
            <div className="h-[3px] overflow-hidden rounded-full bg-foreground/10">
              <div
                className="h-full rounded-full bg-foreground/80 transition-[width] duration-500 ease-out motion-reduce:transition-none"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] tabular-nums text-muted-foreground">
              <span>{formatTime(playing.position_seconds)}</span>
              <span>-{formatTime(remaining)}</span>
            </div>
          </div>
        )}

        {controlError && (
          <p className="flex items-center gap-1 text-xs text-destructive/90">
            <TriangleAlert className="size-3 shrink-0" />
            {controlError}
          </p>
        )}
      </CardContent>
    </Card>
  );
}