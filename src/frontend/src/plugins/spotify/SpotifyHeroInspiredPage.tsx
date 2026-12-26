import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, Bookmark, BookmarkCheck, Check, KeyRound, Laptop2, Library, LoaderCircle, Pencil, Play, RefreshCw, Search, Shuffle, Smartphone, WifiOff, X } from "lucide-react";
import { apiFetch } from "@/hooks/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useDominantColor } from "@/plugins/media/utils";
import { SpotifyHeroWidget } from "./SpotifyPage";

/* ───────────── Types ───────────── */

interface Track { is_playing: boolean; track: string; artists: string; album: string; album_image?: string | null; device?: string | null; device_type?: string | null }
interface Device { id: string; name: string; type: string; is_active: boolean }
interface State { connected: boolean; current: Track | null }
interface Album { id: string; name: string; artist: string; cover_image?: string | null; release_date?: string | null; to_listen?: boolean; in_library?: boolean }
interface Cluster { id: number; name: string; count: number; cover_image?: string | null }
interface AlbumTag { name: string; weight: number }
interface AlbumDetail extends Album { tags?: AlbumTag[]; tracks: Array<{ id: string | null; name: string; duration_ms: number; track_number: number; explicit: boolean }> }
interface Playlist { id: string; name: string; owner?: string | null; count: number; cover_image?: string | null }
interface PlaylistTrack { id: string; name: string; duration_ms: number; artist: string; album: string }
interface PlaylistDetail extends Playlist { description?: string | null; artist: string; tracks: PlaylistTrack[] }
interface Result { id: string; name: string; artist: string; album?: string; cover_image?: string | null; duration_ms?: number }
interface SearchResults { tracks: Result[]; albums: Result[]; playlists: Result[]; artists: Result[] }
interface Collection { kind: "Tag" | "Collection"; title: string; albums: Album[] }

type ContentTab = "albums" | "playlists" | "search";
type AlbumFilter = "all" | "to_listen" | "listened";
type SearchTab = keyof SearchResults;
type SheetName = "album" | "playlist" | "devices" | null;

/* ───────────── Helpers ───────────── */

const errMsg = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);
const post = (path: string) => apiFetch<State>(path, { method: "POST" });
const duration = (ms = 0) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

/* ───────────── Page ───────────── */

export function SpotifyHeroInspiredPage() {
    const [state, setState] = useState<State | null>(null);
    const [devices, setDevices] = useState<Device[]>([]);
    const [clusters, setClusters] = useState<Cluster[]>([]);
    const [libraryAlbums, setLibraryAlbums] = useState<Album[]>([]);
    const [playlists, setPlaylists] = useState<Playlist[]>([]);
    const [queue, setQueue] = useState<Result[]>([]);

    const [tab, setTab] = useState<ContentTab>("albums");
    const [albumFilter, setAlbumFilter] = useState<AlbumFilter>("all");
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<SearchResults | null>(null);
    const [searchTab, setSearchTab] = useState<SearchTab>("tracks");

    const [collection, setCollection] = useState<Collection | null>(null);
    const [album, setAlbum] = useState<AlbumDetail | null>(null);
    const [playlist, setPlaylist] = useState<PlaylistDetail | null>(null);
    const [sheet, setSheet] = useState<SheetName>(null);

    const [editingId, setEditingId] = useState<number | null>(null);
    const [clusterName, setClusterName] = useState("");
    const [busy, setBusy] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [searching, setSearching] = useState(false);
    const [playingId, setPlayingId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const run = async (fallback: string, fn: () => Promise<void>) => {
        try { await fn(); } catch (e) { setError(errMsg(e, fallback)); }
    };
    const busyRun = async (fallback: string, fn: () => Promise<void>) => {
        setBusy(true);
        await run(fallback, fn);
        setBusy(false);
    };
    const load = <T,>(path: string, set: (value: T) => void, empty: T) => apiFetch<T>(path).then(set).catch(() => set(empty));

    const loadQueue = () => load<Result[]>("/spotify/queue", setQueue, []);
    const loadDevices = () => load<Device[]>("/spotify/devices", setDevices, []);
    const refresh = () => run("Unable to reach Spotify", async () => {
        setState(await apiFetch<State>("/spotify/playing"));
        await loadQueue();
        setError(null);
    });

    useEffect(() => {
        void refresh();
        const id = window.setInterval(() => void refresh(), 5000);
        return () => window.clearInterval(id);
    }, []);

    useEffect(() => {
        if (!state?.connected) return;
        void loadDevices();
        void loadQueue();
        void load<Cluster[]>("/spotify/clusters", setClusters, []);
        void load<Playlist[]>("/spotify/playlists", setPlaylists, []);
    }, [state?.connected]);

    /* Actions */

    const connect = () => run("Spotify is not configured", async () => {
        window.location.href = (await apiFetch<{ authorization_url: string }>("/spotify/connect")).authorization_url;
    });
    const transfer = (deviceId: string) => busyRun("Unable to transfer playback", async () => {
        setState(await post(`/spotify/devices/${deviceId}/transfer`));
        await Promise.all([loadDevices(), loadQueue()]);
        setSheet(null);
    });
    const syncAlbums = async () => {
        setSyncing(true);
        await run("Album sync failed", async () => {
            const result = await apiFetch<{ clusters: Cluster[] }>("/spotify/albums/sync", { method: "POST" });
            setClusters(result.clusters);
            setCollection(null);
        });
        setSyncing(false);
    };
    const playAlbum = (target: { id: string }) => {
        setPlayingId(target.id);
        return busyRun("Album playback failed", async () => {
            setState(await post(`/spotify/albums/${target.id}/play`));
            await refresh();
        }).finally(() => window.setTimeout(() => setPlayingId(null), 700));
    };
    const playPlaylist = (target: { id: string }) => busyRun("Playlist playback failed", async () => {
        setState(await post(`/spotify/playlists/${target.id}/play`));
        await refresh();
    });
    const playTrack = (trackId: string) => busyRun("Track playback failed", async () => {
        setState(await post(`/spotify/tracks/${trackId}/play`));
        await loadQueue();
    });

    const openAlbum = (target: { id: string }) => run("Unable to load album", async () => {
        setAlbum(await apiFetch<AlbumDetail>(`/spotify/albums/${target.id}`));
        setSheet("album");
    });
    const openPlaylist = (target: { id: string }) => run("Unable to load playlist", async () => {
        setPlaylist(await apiFetch<PlaylistDetail>(`/spotify/playlists/${target.id}`));
        setSheet("playlist");
    });
    const openCluster = (cluster: Cluster) => run("Unable to load collection", async () => {
        setCollection({ kind: "Collection", title: cluster.name, albums: await apiFetch<Album[]>(`/spotify/clusters/${cluster.id}`) });
    });
    const openTag = (name: string) => run("Unable to load tagged albums", async () => {
        const albums = await apiFetch<(Album & { weight?: number })[]>(`/spotify/albums/by-tag/${encodeURIComponent(name)}`);
        setCollection({ kind: "Tag", title: name, albums: albums.sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0)) });
    });
    const selectAlbumFilter = (filter: AlbumFilter) => run("Unable to load albums", async () => {
        setAlbumFilter(filter);
        if (filter !== "all") {
            setLibraryAlbums(await apiFetch<Album[]>(`/spotify/albums?status=${filter}`));
        }
    });
    const setListenStatus = (target: Album, toListen: boolean) => busyRun("Unable to update album status", async () => {
        await apiFetch(`/spotify/albums/to-listen/${target.id}`, { method: "PUT", body: JSON.stringify({ to_listen: toListen }) });
        const update = (item: Album) => item.id === target.id ? { ...item, to_listen: toListen, in_library: true } : item;
        setLibraryAlbums((items) => items.map(update).filter((item) => albumFilter === "all" || (albumFilter === "to_listen") === item.to_listen));
        setCollection((current) => current && { ...current, albums: current.albums.map(update) });
        setAlbum((current) => current?.id === target.id ? { ...current, to_listen: toListen, in_library: true } : current);
    });
    const addAlbumToLibrary = (target: AlbumDetail) => busyRun("Unable to add album to your Spotify library", async () => {
        const added = await apiFetch<AlbumDetail>(`/spotify/albums/${target.id}/library`, { method: "PUT" });
        setAlbum(added);
        const [updatedClusters, updatedAlbums] = await Promise.all([
            apiFetch<Cluster[]>("/spotify/clusters"),
            albumFilter === "all" ? Promise.resolve(libraryAlbums) : apiFetch<Album[]>(`/spotify/albums?status=${albumFilter}`),
        ]);
        setClusters(updatedClusters);
        setLibraryAlbums(updatedAlbums);
    });
    const openRandom = (albums: Album[]) => {
        if (albums.length > 0) void openAlbum(albums[Math.floor(Math.random() * albums.length)]);
    };

    const search = async (event: FormEvent) => {
        event.preventDefault();
        const q = query.trim();
        if (!q) return setResults(null);
        setSearching(true);
        setSearchTab("tracks");
        await run("Search failed", async () => setResults(await apiFetch<SearchResults>(`/spotify/search?q=${encodeURIComponent(q)}`)));
        setSearching(false);
    };
    const renameCluster = (cluster: Cluster) => {
        const name = clusterName.trim();
        if (!name) return;
        return run("Unable to rename collection", async () => {
            const renamed = await apiFetch<{ id: number; name: string }>(`/spotify/clusters/${cluster.id}/name`, { method: "PUT", body: JSON.stringify({ name }) });
            setClusters((items) => items.map((item) => (item.id === renamed.id ? { ...item, name: renamed.name } : item)));
            setEditingId(null);
        });
    };

    /* Search result behaviour, keyed by tab */
    const pickResult: Record<SearchTab, ((item: Result) => void) | undefined> = {
        tracks: (item) => void playTrack(item.id),
        albums: (item) => void openAlbum(item),
        playlists: (item) => void playPlaylist(item),
        artists: undefined,
    };

    /* ───────── Gate states ───────── */

    if (!state) return <main className="min-h-dvh bg-[#0a0a0b]" />;

    if (!state.connected) {
        return (
            <main className="flex min-h-dvh items-center justify-center bg-[#0a0a0b] px-8 text-white">
                <div className="max-w-xs text-center">
                    <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl bg-white/[0.06] ring-1 ring-white/10">
                        <WifiOff className="size-6 text-white/50" />
                    </div>
                    <h1 className="text-[22px] font-bold tracking-tight">Connect Spotify</h1>
                    <p className="mt-2 text-[15px] leading-snug text-white/50">Control playback and browse your library from here.</p>
                    <Button className="mt-7 h-11 w-full rounded-full bg-white text-[15px] font-semibold text-black hover:bg-white/90" onClick={connect}>
                        Connect account
                    </Button>
                    {error && <p className="mt-4 text-[13px] text-red-300">{error}</p>}
                </div>
            </main>
        );
    }

    const cover = state.current?.album_image;

    return (
        <main className="min-h-dvh w-full max-w-full overflow-x-clip bg-[#0a0a0b] pb-36 text-white antialiased">
            {collection ? (
                <CollectionPage
                    collection={collection}
                    playingId={playingId}
                    onBack={() => setCollection(null)}
                    onRandom={() => openRandom(collection.albums)}
                    onOpen={openAlbum}
                    onPlay={playAlbum}
                />
            ) : (
                <>
                    {/* Hero */}
                    <section className="relative isolate overflow-hidden pb-6">
                        {cover && (
                            <div aria-hidden className="absolute inset-0 -z-10">
                                <img src={cover} alt="" className="size-full scale-150 object-cover opacity-40 blur-3xl" />
                                <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#0a0a0b]/60 to-[#0a0a0b]" />
                            </div>
                        )}
                        <header className="flex items-center justify-between px-5 pt-6">
                            <h1 className="text-[28px] font-bold tracking-tight">Spotify</h1>
                            <div className="flex gap-2">
                                <IconButton label="Playback device" onClick={() => { void loadDevices(); setSheet("devices"); }}>
                                    <DeviceIcon type={state.current?.device_type} />
                                </IconButton>
                                <IconButton label="Reconnect Spotify permissions" onClick={connect}>
                                    <KeyRound className="size-4" />
                                </IconButton>
                                <IconButton label="Sync albums" disabled={syncing} onClick={syncAlbums}>
                                    <RefreshCw className={cn("size-4", syncing && "animate-spin")} />
                                </IconButton>
                            </div>
                        </header>
                        {state.current && (
                            <div className="mx-5 mt-5 h-[min(100vw,440px)] min-h-[320px] overflow-hidden rounded-[22px]">
                                <SpotifyHeroWidget />
                            </div>
                        )}
                    </section>

                    <div className="space-y-8 px-5">
                        {error && <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2.5 text-center text-[13px] text-red-300">{error}</p>}

                        {/* Up next */}
                        {state.current && queue.length > 0 && (
                            <section>
                                <h2 className="mb-2.5 px-1 text-[17px] font-semibold tracking-tight">Up next</h2>
                                <Group>
                                    {queue.slice(0, 5).map((item) => (
                                        <Row key={item.id} lead={<Thumb src={item.cover_image} />} title={item.name} subtitle={item.artist} disabled={busy} onClick={() => playTrack(item.id)} />
                                    ))}
                                </Group>
                            </section>
                        )}

                        {/* Library */}
                        <section className="space-y-5">
                            <Segmented value={tab} options={["albums", "playlists", "search"]} onChange={setTab} />

                            {tab === "albums" && (clusters.length === 0 ? (
                                <button type="button" onClick={syncAlbums} className="flex w-full flex-col items-center gap-1 rounded-2xl bg-white/[0.04] px-6 py-8 text-center ring-1 ring-white/[0.06] transition active:bg-white/[0.07]">
                                    <RefreshCw className={cn("mb-2 size-5 text-white/60", syncing && "animate-spin")} />
                                    <span className="text-[15px] font-medium">Sync saved albums</span>
                                    <span className="text-[13px] text-white/45">Build collections from your library</span>
                                </button>
                            ) : (
                                <>
                                    <Segmented value={albumFilter} options={["all", "to_listen", "listened"]} onChange={(value) => void selectAlbumFilter(value)} label={(value) => value === "all" ? "Collections" : value === "to_listen" ? "To listen" : "Listened"} />
                                    {albumFilter === "all" ? (
                                        <div className="grid grid-cols-2 gap-3">
                                            {clusters.map((cluster) => (
                                                <ClusterCard
                                                    key={cluster.id}
                                                    cluster={cluster}
                                                    editing={editingId === cluster.id}
                                                    clusterName={clusterName}
                                                    onOpen={() => openCluster(cluster)}
                                                    onRename={() => { setEditingId(cluster.id); setClusterName(cluster.name); }}
                                                    onSaveName={() => renameCluster(cluster)}
                                                    onCancelEdit={() => setEditingId(null)}
                                                    onNameChange={setClusterName}
                                                />
                                            ))}
                                        </div>
                                    ) : libraryAlbums.length === 0 ? <Empty>{albumFilter === "to_listen" ? "No albums to listen to" : "No listened albums"}</Empty> : (
                                        <div className="grid grid-cols-2 gap-x-3 gap-y-5">
                                            {libraryAlbums.map((item) => (
                                                <CoverCard key={item.id} cover={item.cover_image} title={item.name} subtitle={item.artist} onOpen={() => void openAlbum(item)} onPlay={() => void playAlbum(item)} />
                                            ))}
                                        </div>
                                    )}
                                </>
                            ))}

                            {tab === "playlists" && (playlists.length === 0 ? <Empty>No playlists found</Empty> : (
                                <div className="grid grid-cols-2 gap-x-3 gap-y-5">
                                    {playlists.map((item) => (
                                        <CoverCard key={item.id} cover={item.cover_image} title={item.name} subtitle={`${item.count} tracks`} disabled={busy} onOpen={() => openPlaylist(item)} onPlay={() => playPlaylist(item)} />
                                    ))}
                                </div>
                            ))}

                            {tab === "search" && (
                                <>
                                    <form onSubmit={search} className="flex items-center gap-2.5 rounded-xl bg-white/[0.07] px-3 py-2.5 transition focus-within:bg-white/[0.1]">
                                        {searching ? <LoaderCircle className="size-4 shrink-0 animate-spin text-white/50" /> : <Search className="size-4 shrink-0 text-white/50" />}
                                        <input value={query} onChange={(e) => setQuery(e.target.value)} enterKeyHint="search" placeholder="Search Spotify" aria-label="Search Spotify" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-white/40" />
                                    </form>
                                    {results && (
                                        <>
                                            <Segmented value={searchTab} options={["tracks", "albums", "playlists", "artists"]} badge={(t) => results[t].length} onChange={setSearchTab} />
                                            {results[searchTab].length === 0 ? <Empty>No {searchTab} found</Empty> : (
                                                <Group>
                                                    {results[searchTab].slice(0, 8).map((item) => (
                                                        <Row
                                                            key={item.id}
                                                            lead={<Thumb src={item.cover_image} round={searchTab === "artists"} />}
                                                            title={item.name}
                                                            subtitle={searchTab === "artists" ? "Artist" : [item.artist, item.album].filter(Boolean).join(" · ")}
                                                            onClick={pickResult[searchTab] && (() => pickResult[searchTab]!(item))}
                                                        />
                                                    ))}
                                                </Group>
                                            )}
                                        </>
                                    )}
                                </>
                            )}
                        </section>
                    </div>
                </>
            )}

            {/* Sheets */}
            <Dialog open={sheet === "devices"} onOpenChange={(open) => !open && setSheet(null)}>
                <Sheet title="Play on" description="Choose where Spotify should play.">
                    <h2 className="text-[22px] font-bold tracking-tight">Play on</h2>
                    <Group className="mt-5">
                        {devices.map((device) => (
                            <Row
                                key={device.id}
                                lead={<span className="flex size-10 items-center justify-center rounded-full bg-white/[0.08]"><DeviceIcon type={device.type} /></span>}
                                title={device.name}
                                trailing={device.is_active && <Check className="size-4 text-emerald-400" />}
                                disabled={busy}
                                onClick={() => transfer(device.id)}
                            />
                        ))}
                    </Group>
                </Sheet>
            </Dialog>

            <Dialog open={sheet === "album"} onOpenChange={(open) => !open && setSheet(null)}>
                {album && (
                    <Sheet title={album.name} description={album.artist} cover={album.cover_image}>
                        <DetailHead cover={album.cover_image} title={album.name} subtitle={album.artist} meta={`${album.release_date || "Unknown release"} · ${album.tracks.length} tracks`} />
                        <div className={cn("mt-4 grid gap-2", album.in_library ? "grid-cols-2" : "grid-cols-1")}>
                            <Button variant="outline" className="h-10 min-w-0 gap-1.5 whitespace-nowrap border-white/15 bg-white/[0.05] px-2 text-[13px] text-white hover:bg-white/[0.1]" disabled={busy || album.in_library} onClick={() => void addAlbumToLibrary(album)}>
                                {album.in_library ? <Check className="size-4 shrink-0" /> : <Library className="size-4 shrink-0" />}
                                {album.in_library ? "In library" : "Add to library"}
                            </Button>
                            {album.in_library && <Button variant="outline" className="h-10 min-w-0 gap-1.5 whitespace-nowrap border-white/15 bg-white/[0.05] px-2 text-[13px] text-white hover:bg-white/[0.1]" disabled={busy} aria-pressed={Boolean(album.to_listen)} aria-label={album.to_listen ? "Remove album from to listen" : "Mark album to listen"} onClick={() => void setListenStatus(album, !album.to_listen)}>
                                {album.to_listen ? <BookmarkCheck className="size-4 shrink-0" /> : <Bookmark className="size-4 shrink-0" />}
                                {album.to_listen ? "To listen" : "Mark to listen"}
                            </Button>}
                        </div>
                        <PlayButton loading={playingId === album.id} onClick={() => playAlbum(album)}>Play album</PlayButton>
                        {album.tags && album.tags.length > 0 && (
                            <div className="-mx-5 mt-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none]">
                                {[...album.tags].sort((a, b) => b.weight - a.weight).slice(0, 8).map((tag) => (
                                    <button key={tag.name} type="button" onClick={() => { setSheet(null); void openTag(tag.name); }} className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/[0.08] px-3 py-1.5 text-[13px] text-white/85 transition active:bg-white/[0.14]">
                                        {tag.name}<span className="text-[11px] tabular-nums text-white/35">{tag.weight.toFixed(2)}</span>
                                    </button>
                                ))}
                            </div>
                        )}
                        <Group className="mt-6">
                            {album.tracks.map((track) => (
                                <Row
                                    key={track.id ?? track.track_number}
                                    lead={<span className="w-5 text-right text-[13px] tabular-nums text-white/35">{track.track_number}</span>}
                                    title={track.name}
                                    trailing={<span className="text-[13px] tabular-nums text-white/40">{duration(track.duration_ms)}</span>}
                                    disabled={busy || !track.id}
                                    onClick={() => track.id && playTrack(track.id)}
                                />
                            ))}
                        </Group>
                    </Sheet>
                )}
            </Dialog>

            <Dialog open={sheet === "playlist"} onOpenChange={(open) => !open && setSheet(null)}>
                {playlist && (
                    <Sheet title={playlist.name} description={playlist.artist} cover={playlist.cover_image}>
                        <DetailHead cover={playlist.cover_image} title={playlist.name} subtitle={playlist.artist || playlist.owner || "Spotify"} meta={`${playlist.tracks.length} tracks`} />
                        {playlist.description && <p className="mt-4 line-clamp-2 text-[14px] leading-snug text-white/50">{playlist.description}</p>}
                        <PlayButton onClick={() => playPlaylist(playlist)}>Play playlist</PlayButton>
                        <Group className="mt-6">
                            {playlist.tracks.map((track, index) => (
                                <Row
                                    key={track.id}
                                    lead={<span className="w-5 text-right text-[13px] tabular-nums text-white/35">{index + 1}</span>}
                                    title={track.name}
                                    subtitle={track.artist}
                                    trailing={<span className="text-[13px] tabular-nums text-white/40">{duration(track.duration_ms)}</span>}
                                    disabled={busy}
                                    onClick={() => playTrack(track.id)}
                                />
                            ))}
                        </Group>
                    </Sheet>
                )}
            </Dialog>
        </main>
    );
}

/* ───────────── Primitives ───────────── */

function DeviceIcon({ type }: { type?: string | null }) {
    return type === "computer" ? <Laptop2 className="size-4" /> : <Smartphone className="size-4" />;
}

function IconButton({ label, children, ...props }: { label: string; children: ReactNode; disabled?: boolean; onClick: () => void }) {
    return <button type="button" aria-label={label} title={label} {...props} className="flex size-9 items-center justify-center rounded-full bg-white/[0.08] text-white/70 backdrop-blur transition hover:bg-white/[0.14] hover:text-white active:scale-95 disabled:opacity-50">{children}</button>;
}

function Segmented<T extends string>({ value, options, badge, label, onChange }: { value: T; options: readonly T[]; badge?: (option: T) => number; label?: (option: T) => string; onChange: (value: T) => void }) {
    return (
        <div role="tablist" className="flex rounded-[10px] bg-white/[0.06] p-0.5">
            {options.map((option) => {
                const count = badge?.(option) ?? 0;
                return (
                    <button key={option} type="button" role="tab" aria-selected={value === option} onClick={() => onChange(option)} className={cn("flex-1 rounded-lg py-1.5 text-[13px] font-medium capitalize transition", value === option ? "bg-white/[0.16] text-white shadow-sm" : "text-white/50")}>
                        {label?.(option) ?? option}{count > 0 && <span className="ml-1 text-white/40">{count}</span>}
                    </button>
                );
            })}
        </div>
    );
}

function Group({ children, className }: { children: ReactNode; className?: string }) {
    return <div className={cn("w-full min-w-0 divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-white/[0.04] ring-1 ring-white/[0.06]", className)}>{children}</div>;
}

function Thumb({ src, round }: { src?: string | null; round?: boolean }) {
    return <span className={cn("block size-11 shrink-0 overflow-hidden bg-white/10", round ? "rounded-full" : "rounded-lg")}>{src && <img src={src} alt="" className="size-full object-cover" />}</span>;
}

function Row({ lead, title, subtitle, trailing, disabled, onClick }: { lead?: ReactNode; title: string; subtitle?: string; trailing?: ReactNode; disabled?: boolean; onClick?: () => void }) {
    const content = (
        <>
            {lead}
            <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{title}</span>
                {subtitle && <span className="block truncate text-[13px] text-white/45">{subtitle}</span>}
            </span>
            {trailing}
        </>
    );
    const base = "flex w-full min-w-0 items-center gap-3 px-3 py-2.5 text-left";
    return onClick
        ? <button type="button" disabled={disabled} onClick={onClick} className={cn(base, "transition active:bg-white/[0.06] disabled:opacity-50")}>{content}</button>
        : <div className={base}>{content}</div>;
}

function Empty({ children }: { children: ReactNode }) {
    return <p className="py-8 text-center text-[14px] text-white/45">{children}</p>;
}

/* Album and playlist tile: square cover, quiet play button, two lines of text. */
function CoverCard({ cover, title, subtitle, loading, disabled, onOpen, onPlay }: { cover?: string | null; title: string; subtitle: string; loading?: boolean; disabled?: boolean; onOpen: () => void; onPlay: () => void }) {
    return (
        <article className="min-w-0">
            <div className="relative">
                <button type="button" disabled={disabled} onClick={onOpen} className="block w-full overflow-hidden rounded-xl bg-white/[0.06] ring-1 ring-white/10 transition active:scale-[0.98]">
                    {cover ? <img src={cover} alt={`${title} cover`} className="aspect-square w-full object-cover" /> : <div className="aspect-square w-full" />}
                </button>
                <button type="button" disabled={disabled} aria-label={`Play ${title}`} onClick={onPlay} className="absolute bottom-2 right-2 flex size-9 items-center justify-center rounded-full bg-white/90 text-black shadow-lg backdrop-blur transition active:scale-90">
                    {loading ? <LoaderCircle className="size-4 animate-spin" /> : <Play className="ml-0.5 size-4 fill-current" />}
                </button>
            </div>
            <p className="mt-2 truncate px-0.5 text-[14px] font-medium">{title}</p>
            <p className="truncate px-0.5 text-[13px] text-white/45">{subtitle}</p>
        </article>
    );
}

/* ───────────── Tag / collection page ───────────── */

function CollectionPage({ collection, playingId, onBack, onRandom, onOpen, onPlay }: { collection: Collection; playingId: string | null; onBack: () => void; onRandom: () => void; onOpen: (album: Album) => void; onPlay: (album: Album) => void }) {
    const [filter, setFilter] = useState<AlbumFilter>("all");
    const albums = collection.albums.filter((album) => filter === "all" || (filter === "to_listen") === Boolean(album.to_listen));
    return (
        <div className="px-5 pt-6">
            <div className="flex items-center justify-between">
                <IconButton label="Back" onClick={onBack}><ArrowLeft className="size-5" /></IconButton>
                <button type="button" disabled={collection.albums.length === 0} onClick={onRandom} className="flex h-9 items-center gap-1.5 rounded-full bg-white/[0.08] px-3.5 text-[13px] font-medium text-white/80 transition active:scale-95 disabled:opacity-40">
                    <Shuffle className="size-3.5" />Random
                </button>
            </div>
            <p className="mt-6 text-[13px] text-white/45">{collection.kind}</p>
            <h1 className="mb-6 text-[28px] font-bold leading-tight tracking-tight">{collection.title}</h1>
            <Segmented value={filter} options={["all", "to_listen", "listened"]} onChange={setFilter} label={(value) => value === "all" ? "All" : value === "to_listen" ? "To listen" : "Listened"} />
            {albums.length === 0 ? <Empty>No albums in this filter</Empty> : null}
            <div className="grid grid-cols-2 gap-x-3 gap-y-5">
                {albums.map((album) => (
                    <CoverCard key={album.id} cover={album.cover_image} title={album.name} subtitle={album.artist} loading={playingId === album.id} onOpen={() => onOpen(album)} onPlay={() => onPlay(album)} />
                ))}
            </div>
        </div>
    );
}

/* ───────────── Bottom sheets ───────────── */

function Sheet({ title, description, cover, children }: { title: string; description: string; cover?: string | null; children: ReactNode }) {
    return (
        <DialogContent className="!bottom-0 !left-1/2 !right-auto !top-auto !w-[100vw] !max-w-md !-translate-x-1/2 !translate-y-0 !grid-cols-1 min-w-0 max-h-[88dvh] overflow-y-auto overflow-x-hidden overscroll-contain rounded-b-none rounded-t-[28px] border-x-0 border-b-0 border-t border-white/10 bg-[#111113] p-0 text-white">
            {cover && (
                <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-72 overflow-hidden">
                    <img src={cover} alt="" className="size-full scale-125 object-cover opacity-40 blur-3xl" />
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#111113]" />
                </div>
            )}
            <DialogHeader className="sr-only"><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>
            <div className="relative w-full min-w-0 px-5 pb-10 pt-6">{children}</div>
        </DialogContent>
    );
}

function DetailHead({ cover, title, subtitle, meta }: { cover?: string | null; title: string; subtitle: string; meta: string }) {
    return (
        <div className="flex items-end gap-4">
            <div className="size-28 shrink-0 overflow-hidden rounded-xl bg-white/10 shadow-[0_18px_50px_rgba(0,0,0,.5)] ring-1 ring-white/10">
                {cover && <img src={cover} alt={`${title} cover`} className="size-full object-cover" />}
            </div>
            <div className="min-w-0 pb-0.5">
                <h2 className="line-clamp-2 text-[22px] font-bold leading-tight tracking-tight">{title}</h2>
                <p className="mt-1 truncate text-[15px] text-white/60">{subtitle}</p>
                <p className="mt-0.5 truncate text-[13px] text-white/40">{meta}</p>
            </div>
        </div>
    );
}

function PlayButton({ loading, onClick, children }: { loading?: boolean; onClick: () => void; children: ReactNode }) {
    return (
        <Button className="mt-5 h-12 w-full rounded-full bg-white text-[15px] font-semibold text-black hover:bg-white/90 active:scale-[0.99]" onClick={onClick}>
            {loading ? <LoaderCircle className="size-4 animate-spin" /> : <Play className="size-4 fill-current" />}{children}
        </Button>
    );
}

/* ───────────── Cluster card (unchanged design) ───────────── */

function ClusterCard({ cluster, editing, clusterName, onOpen, onRename, onSaveName, onCancelEdit, onNameChange }: { cluster: Cluster; editing: boolean; clusterName: string; onOpen: () => void; onRename: () => void; onSaveName: () => void; onCancelEdit: () => void; onNameChange: (value: string) => void }) {
    const color = useDominantColor(cluster.cover_image || undefined);
    return (
        <article className="relative aspect-square min-w-0 w-full overflow-hidden rounded-[18px]">
            <button type="button" className="absolute inset-0 block h-full w-full text-left" onClick={onOpen}>
                {cluster.cover_image ? <img src={cluster.cover_image} alt={`${cluster.name} collection cover`} className="absolute inset-0 h-full w-full object-cover opacity-60 brightness-75" /> : <div className="absolute inset-0 bg-white/5" />}
                <div className="absolute inset-0" style={color ? { background: `linear-gradient(145deg, ${color}25, rgba(0,0,0,.58))` } : { background: "linear-gradient(145deg, rgba(0,0,0,.15), rgba(0,0,0,.58))" }} />
            </button>
            {editing ? (
                <div className="absolute inset-x-2 top-2 z-10 flex items-center gap-1 rounded-lg bg-black/75 p-1.5 backdrop-blur">
                    <input autoFocus value={clusterName} onChange={(event) => onNameChange(event.target.value)} className="min-w-0 flex-1 rounded-md bg-white/10 px-2 py-1 text-xs text-white outline-none" />
                    <button type="button" onClick={onSaveName} aria-label="Save name"><Check className="size-4" /></button>
                    <button type="button" onClick={onCancelEdit} aria-label="Cancel rename"><X className="size-4" /></button>
                </div>
            ) : (
                <>
                    <button type="button" className="absolute inset-0 z-10 flex items-center justify-center p-4 text-center" onClick={onOpen}>
                        <div className="min-w-0 max-w-full">
                            <p className="mx-auto max-w-full truncate px-2 text-[15px] font-semibold tracking-wide text-white drop-shadow-lg">{cluster.name}</p>
                            <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.16em] text-white/65 drop-shadow-sm">{cluster.count} albums</p>
                        </div>
                    </button>
                    <button type="button" className="absolute right-2 bottom-2 z-20 flex size-8 items-center justify-center rounded-full bg-black/30 text-white/75 backdrop-blur transition hover:bg-black/50 hover:text-white" onClick={onRename} aria-label={`Rename ${cluster.name}`}>
                        <Pencil className="size-3.5" />
                    </button>
                </>
            )}
        </article>
    );
}