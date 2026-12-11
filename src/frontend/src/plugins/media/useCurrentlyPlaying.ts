import { useEffect, useState } from "react";
import { apiFetch } from "@/hooks/api";

export interface PlayingState {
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

type ControlResponse = { status: string; state?: PlayingState; message?: string };

const POLL_MS = 5000;
const post = (path: string, body: unknown = {}) =>
  apiFetch<ControlResponse>(path, { method: "POST", body: JSON.stringify(body) });

/** Polls what's playing, resolves its poster/title, and exposes playback controls. */
export function useCurrentlyPlaying() {
  const [playing, setPlaying] = useState<PlayingState | null>(null);
  const [details, setDetails] = useState<{ title: string | null; poster: string | null }>({ title: null, poster: null });
  const [loading, setLoading] = useState(true);
  const [controlling, setControlling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPlaying = async () => {
      try {
        const result = await apiFetch<{ items: PlayingState[] }>("/media/playing", { method: "GET" });
        setPlaying(result?.items?.[0] ?? null);
      } catch (e) {
        console.error("Failed to fetch playing media", e);
        setPlaying(null);
      } finally {
        setLoading(false);
      }
    };
    void fetchPlaying();
    const id = setInterval(fetchPlaying, POLL_MS);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setDetails({ title: null, poster: null });
    if (!playing) return;
    apiFetch<{ title?: string; poster_path?: string | null }>(`/media/items/${playing.media_type}/${playing.tmdb_id}`)
      .then((d) => {
        if (!cancelled) setDetails({ title: d.title ?? null, poster: d.poster_path ?? null });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [playing?.media_type, playing?.tmdb_id]);

  /** Runs one control request with shared busy/error handling. Returns the response on success. */
  const act = async (fallback: string, request: () => Promise<ControlResponse>) => {
    if (!playing) return;
    setControlling(true);
    setError(null);
    try {
      const response = await request();
      if (response.status !== "success") throw new Error(response.message || fallback);
      return response;
    } catch (e) {
      setError(e instanceof Error ? e.message : fallback);
    } finally {
      setControlling(false);
    }
  };

  const base = playing ? `/media/${encodeURIComponent(playing.agent_id)}` : "";

  const togglePlayback = async () => {
    const response = await act("Playback control failed", () => post(`${base}/toggle_pause`));
    if (response && playing) {
      setPlaying({ ...playing, ...(response.state ?? { status: playing.status === "playing" ? "paused" : "playing" }) });
    }
  };

  const seekBy = (deltaSeconds: number) =>
    act("Playback control failed", () => post(`${base}/seek_by`, { delta_seconds: deltaSeconds }));

  const fullscreen = () => act("Playback control failed", () => post(`${base}/fullscreen`));

  const canSkip = playing?.media_type === "series" && playing.season_number != null && playing.episode_number != null;

  const nextEpisode = async () => {
    if (!playing || playing.media_type !== "series" || playing.season_number == null || playing.episode_number == null) return;
    const body = {
      media_type: "series",
      tmdb_id: playing.tmdb_id,
      season_number: playing.season_number,
      episode_number: playing.episode_number + 1,
      agent_id: playing.agent_id,
    };
    await act("Could not open the next episode", () => post("/media/stream", body));
  };

  return {
    playing,
    title: details.title ?? playing?.title ?? null,
    posterPath: details.poster,
    loading,
    controlling,
    error,
    canSkip,
    togglePlayback,
    seekBy,
    fullscreen,
    nextEpisode,
  };
}