import { useEffect, useRef, useState } from "react";
import { Textarea } from "./ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { useNavigation } from "@/hooks/NavigationContext";
import CommandResultRenderer from "./CommandResultRenderer";
import StreamingLLMResponse from "./StreamingLLMResponse";
import WriteConfirmDialog from "./WriteConfirmDialog";
import { MarkdownRenderer } from "./MarkdownRenderer";
import type { CommandResult } from "@/plugins/types";
import {
  BrainIcon,
  ZapIcon,
  LoaderCircleIcon,
  XIcon,
  SparklesIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

type ChatMessage = { role: "user" | "assistant"; content: string };

// The event vocabulary emitted by POST /command/stream.
type StreamEvent =
  | { type: "text"; content: string }
  | { type: "tool_start"; tool: string; plugin: string; status: string }
  | { type: "tool_end"; tool: string; result: string }
  | {
      type: "confirm_write";
      token: string;
      tool: string;
      title: string;
      args: Record<string, unknown>;
    }
  | { type: "result"; result: CommandResult };

// Read an SSE response body, yielding one parsed event per `data:` block.
// The backend frames each event as `data: {json}\n\n`, so we split the buffer
// on blank lines and extract the `data:` payload.
async function* readStreamEvents(
  body: ReadableStream<Uint8Array>
): AsyncGenerator<StreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let sep: number;
      while ((sep = buffer.indexOf("\n\n")) !== -1) {
        const block = buffer.slice(0, sep);
        buffer = buffer.slice(sep + 2);
        const dataLine = block
          .split("\n")
          .find((line) => line.startsWith("data:"));
        if (!dataLine) continue;
        try {
          yield JSON.parse(dataLine.slice(5).trim()) as StreamEvent;
        } catch {
          // skip a malformed event rather than killing the stream
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export default function CommandBar({
  onClose,
  longComponent,
  embedded = false,
  onNavigate,
}: {
  onClose: () => void;
  longComponent?: React.ReactNode;
  embedded?: boolean;
  onNavigate?: (pageId: string, params?: Record<string, unknown>) => void;
}) {
  // Show close button only in companion mode (when longComponent is provided)
  const isCompanionMode = !embedded && !!longComponent;
  const [searchTerm, setSearchTerm] = useState("");
  const [result, setResult] = useState<CommandResult | null>(null);
  const [streaming, setStreaming] = useState<{
    tools: { plugin: string; status: string; active: boolean }[];
    content: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [pendingWrite, setPendingWrite] = useState<{
    token: string;
    title: string;
    args: Record<string, unknown>;
  } | null>(null);
  const [mode, setMode] = useState<"normal" | "llm">("llm");
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const { navigate } = useNavigation();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Focus the textarea on mount
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  // Close the command window on Escape in dedicated mode
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("command") !== "1") return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") window.close();
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, []);

  // POST to /command/confirm-write with the user's decision, then clear
  // the dialog.  The backend resumes the paused LLM stream accordingly.
  const resolveWrite = async (confirmed: boolean) => {
    if (!pendingWrite) return;
    const { token } = pendingWrite;
    setPendingWrite(null);
    await fetch("/command/confirm-write", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, confirmed }),
    }).catch((err) => console.error("Write confirmation error:", err));
  };

  const handleSubmit = async (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey || !searchTerm.trim()) return;
    // The textarea would otherwise insert a newline on Enter — submit instead.
    e.preventDefault();

    setLoading(true);
    setResult(null);
    setStreaming(null);
    const input = searchTerm.trim();
    const history = mode === "llm" ? chatHistory : [];
    if (mode === "llm") {
      setChatHistory((messages) => [
        ...messages,
        { role: "user", content: input },
      ]);
    }
    setSearchTerm("");

    // Tracked locally so each event re-sets the full streaming state.
    let content = "";
    let tools: { plugin: string; status: string; active: boolean }[] = [];

    try {
      const res = await fetch("/command/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input, mode, history }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`Command stream failed (${res.status})`);
      }

      for await (const event of readStreamEvents(res.body)) {
        if (event.type === "text") {
          content += event.content;
          setStreaming({ tools, content });
        } else if (event.type === "tool_start") {
          // Each tool call gets its own line — a new entry, running.
          tools = [
            ...tools,
            { plugin: event.plugin, status: event.status, active: true },
          ];
          setStreaming({ tools, content });
        } else if (event.type === "tool_end") {
          // Keep the line visible once its tool finishes — only stop the
          // spinner so it no longer looks like it's still running.
          tools = tools.map((t, i) =>
            i === tools.length - 1 ? { ...t, active: false } : t
          );
          setStreaming({ tools, content });
        } else if (event.type === "confirm_write") {
          // LLM wants to execute a write — pause and ask the user.
          setPendingWrite({
            token: event.token,
            title: event.title,
            args: event.args,
          });
        } else if (event.type === "result") {
          const r = event.result;
          if (r.action === "navigate" && r.data?.navigate_to) {
            const navigateTo = r.data.navigate_to as string;
            const params = r.data?.params as Record<string, unknown> | undefined;
            if (onNavigate) onNavigate(navigateTo, params)
            else navigate(navigateTo, params);
            if (!embedded) onClose();
            return;
          }
          if (r.success && r.action === "LLM_RESPONSE") {
            // The streaming view already shows the full answer — keep it.
            setStreaming({ tools, content });
            if (mode === "llm") {
              setChatHistory((messages) => [
                ...messages,
                { role: "assistant", content },
              ]);
            }
          } else {
            // Data card or error — render through the normal renderer.
            setStreaming(null);
            setResult(r);
          }
        }
      }
    } catch (err) {
      console.error("Command error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={
        embedded
          ? "flex h-full min-h-0 flex-col bg-transparent text-foreground"
          : "fixed inset-0 z-50 flex flex-col justify-between bg-background text-foreground pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      }
    >
      <div
        className={
          embedded
            ? "min-h-0 flex-1 overflow-y-auto px-3 pb-3"
            : `flex-1 overflow-y-auto px-4 ${isCompanionMode ? 'pt-2' : 'pt-4'}`
        }
      >
        {/* Close button in companion mode only */}
        {isCompanionMode && (
          <div className="flex justify-end items-start mb-2">
            <button
              onClick={onClose}
              className="p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              aria-label="Close"
            >
              <XIcon className="w-5 h-5" />
            </button>
          </div>
        )}

        {pendingWrite && (
          <WriteConfirmDialog
            title={pendingWrite.title}
            args={pendingWrite.args}
            onConfirm={() => resolveWrite(true)}
            onCancel={() => resolveWrite(false)}
          />
        )}
        {chatHistory.length > 0 && (
          <div className="mb-4 space-y-3">
            {(streaming && chatHistory.at(-1)?.role === "assistant"
              ? chatHistory.slice(0, -1)
              : chatHistory
            ).map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={cn(
                  "rounded-xl px-3 py-2 text-sm",
                  message.role === "user"
                    ? "ml-8 bg-primary text-primary-foreground"
                    : "mr-4 bg-muted"
                )}
              >
                {message.role === "assistant" ? (
                  <MarkdownRenderer content={message.content} />
                ) : (
                  message.content
                )}
              </div>
            ))}
          </div>
        )}
        {result ? (
          <CommandResultRenderer result={result} onResult={setResult} />
        ) : streaming ? (
          <StreamingLLMResponse
            tools={streaming.tools}
            content={streaming.content}
          />
        ) : !pendingWrite ? (
          embedded ? (
            <div className="flex h-full items-center justify-center px-5">
              <div className="max-w-sm text-center">
                <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-[1.25rem] border border-violet-300/15 bg-violet-400/10 text-violet-300 shadow-[0_18px_50px_-24px_rgba(139,92,246,0.55)]">
                  <SparklesIcon className="size-6" />
                </div>
                <p className="text-lg font-semibold">Toto is ready</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ask a question, manage your day, or use connected tools.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col h-full">
              <div className="h-[10%] opacity-80">{longComponent}</div>
            </div>
          )
        ) : null}
      </div>
      <div
        className={
          embedded
            ? "shrink-0 px-3 pb-3 pt-2 flex items-end gap-2"
            : "pb-16 pt-10 px-4 flex items-end gap-2"
        }
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Command mode"
              disabled={loading}
              className="shrink-0 p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {mode === "llm" ? (
                <BrainIcon className="w-5 h-5" />
              ) : (
                <ZapIcon className="w-5 h-5" />
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="flex flex-col p-2 min-w-[100px]">
            <DropdownMenuItem
              onClick={() => setMode("normal")}
              className={cn(
                "flex items-center gap-2 cursor-pointer",
                mode === "normal" && "bg-accent text-accent-foreground"
              )}
            >
              <ZapIcon className="w-4 h-4" />
              Fast
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => setMode("llm")}
              className={cn(
                "flex items-center gap-2 cursor-pointer",
                mode === "llm" && "bg-accent text-accent-foreground"
              )}
            >
              <BrainIcon className="w-4 h-4" />
              LLM
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="relative w-full">
          <Textarea
            ref={textareaRef}
            className="text-foreground pr-10 leading-5 min-h-9 max-h-[calc(3_*_1.25rem_+_1rem_+_2px)] resize-none overflow-y-auto"
            placeholder="Type a command..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={handleSubmit}
            disabled={loading}
          />
          {loading ? (
            <LoaderCircleIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-muted-foreground animate-spin" />
          ) : (
            searchTerm && (
              <button
                type="button"
                aria-label="Clear input"
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 p-0.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                <XIcon className="w-4 h-4" />
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
}