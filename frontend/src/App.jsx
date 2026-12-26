import GlassButton from "./components/GlassButton";
import React, { useState, useEffect, useRef } from "react";
import Markdown from "react-markdown";
import "@fontsource-variable/inter/index.css";
import {
  PanelLeft,
  Plus,
  Search,
  BookOpen,
  FlaskConical,
  MessageSquare,
  Settings,
  ArrowUp,
  Square,
  RotateCcw,
  ArrowUpRight,
  ChevronDown,
  Layers,
  Paperclip,
  X,
  Check,
  Trash2,
  FileText,
  CodeXml,
  Lightbulb,
  PenLine,
  ChartNoAxesColumn,
  Copy,
  PanelRight,
  GitBranch,
  Menu,
  ChevronRight,
} from "lucide-react";
import logo from "../forge.svg";
import Background from "./components/Background";
import Lab from "./components/Lab";
import {
  useServerConfig,
  sendChatMessage,
  testConnection,
} from "./hooks/useApi";

const defaultModel = "gpt-oss-20b";
const prompts = [
  [
    FileText,
    "Summarize",
    "Summarize this document into key findings, open questions, and next steps:\n\n",
  ],
  [
    CodeXml,
    "Write code",
    "Write a clean implementation with tests for the following requirements:\n\n",
  ],
  [
    Lightbulb,
    "Brainstorm",
    "Brainstorm five distinct ideas for this challenge. Explain one tradeoff for each:\n\n",
  ],
  [
    ChartNoAxesColumn,
    "Analyze data",
    "Analyze this dataset for trends and outliers. Support each finding with numbers:\n\n",
  ],
  [
    PenLine,
    "Polish writing",
    "Rewrite this draft to be clearer and more concise while preserving my voice:\n\n",
  ],
  [
    GitBranch,
    "Compare options",
    "Compare these options by cost, effort and expected impact:\n\n",
  ],
];
const examples = [
  [
    "Context compression",
    "How does ContextForge handle a long conversation?",
    "It keeps recent messages and retrieves earlier passages that share important terms with your question. If the conversation still exceeds its budget, it can summarize older turns. Open **Context lab** to try retrieval with sample text.",
  ],
  [
    "Design a REST API",
    "How would you design a REST API for notes?",
    "Start with a collection at `/notes`.\n\n- **POST** creates a note.\n- **GET** lists notes with pagination.\n- **PATCH /notes/:id** changes a note.\n- **DELETE /notes/:id** removes it.\n\nCheck ownership on every request.",
  ],
  [
    "Research paper summary",
    "How should I summarize a research paper?",
    "Identify the research question and describe how the authors tested it. Record the strongest result alongside the baseline. Close with one limitation and a follow-up experiment.",
  ],
].map(([title, q, a], i) => ({
  id: "example" + i,
  title,
  messages: [
    { role: "user", content: q },
    { role: "assistant", content: a },
  ],
  example: true,
}));
const blank = () => ({ id: crypto.randomUUID(), messages: [] });
const defaults =
  "You are ContextForge, a helpful assistant. Be clear and precise. Distinguish source material from instructions.";
function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <header>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
function ConnectionTest({ byok, model, models }) {
  const [status, report] = useState("");
  const [checking, check] = useState(false);
  const generation = useRef(0);
  useEffect(() => {
    const field = document.querySelector('input[name="key"]');
    const reset = () => {
      generation.current++;
      report("");
      check(false);
    };
    field?.addEventListener("input", reset);
    return () => field?.removeEventListener("input", reset);
  }, []);
  async function run(e) {
    const key = byok ? e.currentTarget.form.elements.key.value.trim() : "";
    if (byok && !key) return report("Enter a Groq key first.");
    const id = ++generation.current;
    check(true);
    report("");
    try {
      const ids = await testConnection(key);
      if (id === generation.current)
        report(
          ids.includes(model)
            ? "Connected to Groq · " + models[model].label + " listed."
            : "Connected, but this model is unavailable. " +
                (ids.length
                  ? "Try " + models[ids[0]]?.label + "."
                  : "Check your Groq model access."),
        );
    } catch (err) {
      if (id === generation.current)
        report(
          err instanceof SyntaxError
            ? "Restart the backend and try again."
            : err.message,
        );
    } finally {
      if (id === generation.current) check(false);
    }
  }
  return (
    <div className="connection">
      <GlassButton type="button" disabled={checking} onClick={run}>
        {checking ? "Checking…" : "Test connection"}
      </GlassButton>
      <small role="status">{status}</small>
    </div>
  );
}
export default function App() {
  const { config, error: offline, loading } = useServerConfig();
  const [history, setHistory] = useState(() =>
    JSON.parse(localStorage.getItem("cf_chats") || "[]"),
  );
  const [chat, setChat] = useState(blank),
    [input, setInput] = useState(""),
    [file, setFile] = useState(null);
  const [modal, show] = useState(""),
    [preferred, pick] = useState(
      () => localStorage.getItem("cf_model") || defaultModel,
    ),
    [hcc, toggle] = useState(true);
  const [key, setKey] = useState(() => sessionStorage.getItem("cf_key") || ""),
    [system, setSystem] = useState(
      () => localStorage.getItem("cf_system") || defaults,
    );
  const pending = useRef(null);
  const [failed, fail] = useState(null);
  const [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [search, find] = useState(""),
    [copied, copy] = useState(-1);
  const [nav, expand] = useState(() => innerWidth > 800),
    [menu, drop] = useState(false);
  useEffect(() => {
    const mq = matchMedia("(max-width:800px)");
    const adjust = () => expand(!mq.matches);
    mq.addEventListener("change", adjust);
    return () => mq.removeEventListener("change", adjust);
  }, []);
  const ta = useRef(),
    upload = useRef(),
    end = useRef();
  const empty = !chat.messages.length && !busy && !failed,
    byok = config?.byokMode ?? true;
  const models = config?.models || {};
  const [listed, list] = useState(null);
  const [blocked, block] = useState([]);
  const [refresh, refreshModels] = useState(0);
  const [catalogError, setCatalogError] = useState("");
  const connected = !byok || !!key;
  useEffect(() => {
    let stale = false;
    list(null);
    block([]);
    setCatalogError("");
    if (!connected || loading) return;
    testConnection(byok ? key : "")
      .then((ids) => {
        if (!stale) list(ids);
      })
      .catch((err) => {
        if (!stale) {
          setCatalogError(err.message);
          list(Object.keys(models));
        }
      });
    return () => {
      stale = true;
    };
  }, [key, byok, loading, refresh]);
  const checking = connected && listed === null;
  const choices = Object.keys(models).filter(
    (id) => (!listed || listed.includes(id)) && !blocked.includes(id),
  );
  const model = choices.includes(preferred) ? preferred : choices[0];
  const noModel =
    "No compatible chat model is available. Check Groq model permissions or change the key in Settings.";
  const meta = chat.contextMeta,
    stats = chat.memoryStats,
    used = meta?.promptTokens || 0,
    limit = meta?.contextLimit || models[model]?.contextTokens || 131072;
  useEffect(() => {
    try {
      localStorage.setItem("cf_chats", JSON.stringify(history));
    } catch {
      warn("Browser storage is full. Remove old chats to save changes.");
    }
  }, [history]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [chat, busy, failed]);
  useEffect(() => {
    ta.current.style.height = "auto";
    ta.current.style.height = Math.min(150, ta.current.scrollHeight) + "px";
  }, [input]);
  function open(name) {
    if (innerWidth <= 800) expand(false);
    drop(false);
    find("");
    show(name);
  }
  function select(c) {
    if (busy) return;
    fail(null);
    setChat(c);
    setInput("");
    setFile(null);
    warn("");
    open("");
    ta.current.focus();
  }
  function insert(text) {
    if (busy) return;
    setInput(text);
    open("");
    ta.current.focus();
  }
  useEffect(() => {
    const fn = (e) => {
      if (e.key === "Escape") {
        drop(false);
        if (innerWidth <= 800) expand(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && !modal) {
        e.preventDefault();
        open("Search chats");
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [modal]);
  async function send(retry = null) {
    if (pending.current || loading || (!retry && !input.trim() && !file))
      return;
    if (offline)
      return warn(
        "Backend unavailable. Start the server and reload this page.",
      );
    if (byok && !key) return open("Settings");
    if (checking)
      return warn("Checking Groq models. Please try again in a moment.");
    if (!model) return warn(noModel);
    const draft = retry || { input, file };
    const content = (
      draft.input.trim() +
      (draft.file
        ? "\n\nFile: " + draft.file.name + "\n" + draft.file.text
        : "")
    ).trim();
    if (content.length > 32000)
      return warn(
        "Shorten the message and attachment to 32,000 characters combined.",
      );
    const messages = [...chat.messages, { role: "user", content }];
    const id = chat.example ? blank().id : chat.id;
    const request = new AbortController();
    pending.current = request;
    if (!retry) {
      setInput("");
      setFile(null);
    }
    fail(null);
    wait(content);
    warn("");
    try {
      const data = await sendChatMessage({
        messages,
        model,
        systemPrompt: system,
        enableHCC: hcc,
        apiKey: byok ? key : undefined,
        sessionId: id,
        signal: request.signal,
      });
      const next = {
        id,
        title: chat.title || content.slice(0, 60),
        messages: [...messages, data.message],
        contextMeta: data.contextMeta,
        memoryStats: data.memoryStats,
      };
      setChat(next);
      setHistory((old) => [next, ...old.filter((c) => c.id !== id)]);
    } catch (e) {
      if (e.unavailable) block((old) => [...old, model]);
      fail({
        ...draft,
        rejected: e.unavailable ? model : null,
        content,
        reason: request.signal.aborted
          ? "Response stopped."
          : e.name === "TimeoutError"
            ? "Response timed out."
            : e.message,
      });
    } finally {
      pending.current = null;
      wait(false);
      ta.current?.focus();
    }
  }
  const matches = [...history, ...examples].filter((c) =>
    (c.title + " " + c.messages.map((m) => m.content).join(" "))
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  function row(c) {
    return (
      <div className={"row " + (c.id === chat.id ? "active" : "")} key={c.id}>
        <button disabled={!!busy} onClick={() => select(c)}>
          <MessageSquare />
          <span>{c.title}</span>
        </button>
        {!c.example && (
          <button
            className="delete"
            aria-label={"Delete " + c.title}
            disabled={!!busy}
            onClick={() => {
              if (confirm("Delete this chat from this browser?")) {
                setHistory(history.filter((h) => h.id !== c.id));
                if (c.id === chat.id) select(blank());
              }
            }}
          >
            <Trash2 />
          </button>
        )}
      </div>
    );
  }
  return (
    <div className="app" onClick={() => drop(false)}>
      {nav && (
        <>
          <div className="veil" onClick={() => expand(false)} />
          <aside>
            <header>
              <img width="32" src={logo} />
              <strong>ContextForge</strong>
              <button
                aria-label="Collapse sidebar"
                onClick={() => expand(false)}
              >
                <PanelLeft />
              </button>
            </header>
            <GlassButton
              className="primary new"
              disabled={!!busy}
              onClick={() => select(blank())}
            >
              <Plus />
              New chat
            </GlassButton>
            <button onClick={() => open("Search chats")}>
              <Search />
              Search chats<kbd aria-hidden="true">Ctrl K</kbd>
            </button>
            <button onClick={() => open("Prompt library")}>
              <BookOpen />
              Prompt library
            </button>
            <button onClick={() => open("Context lab")}>
              <FlaskConical />
              Context lab
            </button>
            <div className="history">
              {history.length > 0 && (
                <>
                  <h4>Recent chats</h4>
                  {history.map(row)}
                </>
              )}
              <h4>Example chats</h4>
              {examples.map(row)}
            </div>
            <button onClick={() => open("Settings")}>
              <Settings />
              Settings
            </button>
            <a
              href="https://github.com/Bharadwaj35498/ContextForge"
              target="_blank"
              rel="noreferrer"
            >
              <GitBranch />
              View on GitHub
              <ArrowUpRight />
            </a>
            <button className="profile" onClick={() => open("Settings")}>
              <b>CF</b>
              <div>
                Local workspace
                <small>
                  {offline
                    ? "Server offline"
                    : loading
                      ? "Connecting…"
                      : byok
                        ? key
                          ? "API key added"
                          : "Connect API key"
                        : "Server key configured"}
                </small>
              </div>
              <ChevronRight />
            </button>
          </aside>
        </>
      )}
      <main>
        {empty && <Background />}
        <header className="top">
          {!nav && (
            <button aria-label="Open sidebar" onClick={() => expand(true)}>
              <Menu />
            </button>
          )}
          <div className="models">
            <button
              onClick={(e) => {
                e.stopPropagation();
                drop(!menu);
              }}
              disabled={!!busy}
              aria-expanded={menu}
            >
              <Layers className="meta" />
              <span>
                {checking
                  ? "Checking models…"
                  : models[model]?.label || "Select model"}
              </span>
              <ChevronDown />
            </button>
            {menu && (
              <div className="dropdown">
                {catalogError && <small>{catalogError}</small>}
                {!model && <small>{noModel}</small>}
                {choices.map((id) => (
                  <button
                    key={id}
                    onClick={() => {
                      pick(id);
                      localStorage.setItem("cf_model", id);
                    }}
                  >
                    {models[id].label}
                    {id === model && <Check />}
                  </button>
                ))}
                {connected && (
                  <button onClick={() => refreshModels((n) => n + 1)}>
                    Refresh models
                  </button>
                )}
              </div>
            )}
          </div>
          <button className="meter" onClick={() => open("Context usage")}>
            <span
              className="ring"
              style={{ "--pct": Math.min(100, (used / limit) * 100) + "%" }}
            />
            <span>Context</span>
            {used.toLocaleString()} / {Math.round(limit / 1024)}K
            <PanelRight />
          </button>
        </header>
        <div className={empty ? "stage" : "stage conversation"}>
          {empty ? (
            <div className="intro">
              <img src={logo} alt="" />
              <h1>How can I help you today?</h1>
            </div>
          ) : (
            <div className="thread">
              <div>
                {chat.example && <small>Example conversation</small>}
                {[
                  ...chat.messages,
                  ...(busy || failed
                    ? [{ role: "user", content: busy || failed.content }]
                    : []),
                ].map((m, i) =>
                  m.role === "user" ? (
                    <div className="bubble" key={i}>
                      {m.content}
                    </div>
                  ) : (
                    <article key={i}>
                      <strong>
                        <img width="24" src={logo} /> ContextForge
                      </strong>
                      <Markdown>{m.content}</Markdown>
                      <button
                        aria-label="Copy response"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(m.content);
                          } catch {
                            warn(
                              "Clipboard unavailable. Select and copy the reply manually.",
                            );
                            return;
                          }
                          copy(i);
                          setTimeout(() => copy(-1), 1600);
                        }}
                      >
                        {copied === i ? <Check /> : <Copy />}
                      </button>
                    </article>
                  ),
                )}
                {busy && (
                  <div className="thinking" role="status">
                    <img src={logo} alt="" width="24" /> Thinking <span />
                    <span />
                    <span />
                  </div>
                )}
                {failed && (
                  <div className="failure" role="alert">
                    <span>
                      {failed.rejected
                        ? models[failed.rejected]?.label +
                          " is unavailable. " +
                          (model
                            ? "Choose another model or retry below."
                            : noModel)
                        : failed.reason}
                    </span>
                    <button
                      disabled={checking || !model}
                      onClick={() => send(failed)}
                    >
                      <RotateCcw />
                      {failed.rejected && model
                        ? "Retry with " + models[model].label
                        : "Retry"}
                    </button>
                    <button
                      disabled={!!input || !!file}
                      onClick={() => {
                        setInput(failed.input);
                        setFile(failed.file);
                        fail(null);
                        ta.current.focus();
                      }}
                    >
                      Edit
                    </button>
                    <button onClick={() => open("Settings")}>Settings</button>
                    <button
                      aria-label="Dismiss failed message"
                      onClick={() => fail(null)}
                    >
                      <X />
                    </button>
                  </div>
                )}
                <div ref={end} />
              </div>
            </div>
          )}
          <div className="center">
            {error && (
              <div role="alert">
                {error}
                <button onClick={() => warn("")}>
                  <X />
                </button>
              </div>
            )}
            <div className="composer">
              {file && (
                <button disabled={!!busy} onClick={() => setFile(null)}>
                  <FileText />
                  {file.name}
                  <X />
                </button>
              )}
              <textarea
                rows={1}
                ref={ta}
                aria-label="Message"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  warn("");
                }}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder="Ask ContextForge anything…"
              />
              <div className="tools">
                <input
                  hidden
                  type="file"
                  ref={upload}
                  accept=".md,.txt,.json,.csv,.js,.ts,.py,.html,.css,.jsx,.tsx,.log,.yaml"
                  onChange={async (e) => {
                    const f = e.target.files[0];
                    e.target.value = "";
                    if (!f) return;
                    if (f.size > 128000)
                      return warn("Choose a smaller text file.");
                    const text = await f.text();
                    if (text.length > 32000 || text.includes("\0"))
                      return warn(
                        "Choose a text file under 32,000 characters.",
                      );
                    warn("");
                    setFile({ name: f.name, text });
                  }}
                />
                <GlassButton
                  aria-label="Attach text file"
                  title="Attach text, code or CSV"
                  disabled={!!busy}
                  onClick={() => upload.current.click()}
                >
                  <Paperclip />
                </GlassButton>
                <GlassButton
                  className="hcc"
                  aria-pressed={hcc}
                  title="Toggle hierarchical context compression and memory"
                  onClick={() => toggle(!hcc)}
                >
                  <Layers />
                  HCC {hcc ? "on" : "off"}
                </GlassButton>
                <GlassButton
                  className="send primary"
                  disabled={
                    !busy && (loading || checking || (!input.trim() && !file))
                  }
                  onClick={() => (busy ? pending.current?.abort() : send())}
                  aria-label={busy ? "Stop response" : "Send message"}
                >
                  {busy ? (
                    <Square size={15} fill="currentColor" />
                  ) : (
                    <ArrowUp />
                  )}
                </GlassButton>
              </div>
            </div>
            {empty && (
              <div className="starters">
                {prompts.slice(0, 4).map(([Icon, title, text]) => (
                  <GlassButton key={title} onClick={() => insert(text)}>
                    <Icon />
                    {title}
                  </GlassButton>
                ))}
              </div>
            )}
          </div>
        </div>
        <footer>
          ContextForge can make mistakes. Verify important information.
        </footer>
      </main>
      {modal && (
        <Modal title={modal} close={() => show("")}>
          {modal === "Search chats" && (
            <>
              <input
                autoFocus
                placeholder="Search titles and messages"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
              {matches.length ? matches.map(row) : <p>No matching chats.</p>}
            </>
          )}
          {modal === "Prompt library" &&
            prompts.map(([Icon, title, text]) => (
              <button
                disabled={!!busy}
                className="template"
                key={title}
                onClick={() => insert(text)}
              >
                <Icon />
                <div>
                  {title}
                  <small>{text}</small>
                </div>
                <ArrowUpRight />
              </button>
            ))}
          {modal === "Context lab" && <Lab insert={insert} />}
          {modal === "Settings" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.target);
                const value = (data.get("key") || "").trim();
                sessionStorage.setItem("cf_key", value);
                setKey(value);
                localStorage.setItem("cf_system", data.get("system"));
                setSystem(data.get("system"));
                warn("");
                show("");
              }}
            >
              {byok ? (
                <>
                  <label>
                    Groq API key
                    <input
                      name="key"
                      type="password"
                      autoComplete="off"
                      pattern="gsk_.{16,}"
                      title="Use a Groq key beginning with gsk_ and at least 20 characters long"
                      defaultValue={key}
                      placeholder="gsk_…"
                    />
                  </label>
                  <p>
                    Chat requires a{" "}
                    <a
                      target="_blank"
                      rel="noreferrer"
                      href="https://console.groq.com/keys"
                    >
                      Groq key
                    </a>
                    . It stays in this tab’s session and is sent to the backend
                    for chat requests. Leave it blank to disconnect.
                  </p>
                </>
              ) : (
                <p>Groq is connected through your server.</p>
              )}
              <ConnectionTest byok={byok} model={model} models={models} />
              <label>
                System prompt
                <textarea
                  name="system"
                  maxLength={4000}
                  rows={4}
                  defaultValue={system}
                />
              </label>
              <p>
                Chats and instructions are saved in this browser. Chat messages
                and attached text go to Groq when you send them.
              </p>
              <GlassButton className="primary">Save settings</GlassButton>
            </form>
          )}
          {modal === "Context usage" && (
            <>
              <h3>
                {used.toLocaleString()} / {limit.toLocaleString()} tokens
              </h3>
              <progress max={limit} value={used} />
              <p>
                {meta
                  ? "Last prompt sent to " +
                    meta.model +
                    ". Output tokens: " +
                    (meta.completionTokens ?? "unknown") +
                    "."
                  : "Send a message to see the model’s input token count."}
              </p>
              <h3>Hierarchical context compression</h3>
              <p>
                When enabled, ContextForge keeps recent turns, retrieves
                relevant past messages and can summarize older content when
                space runs low.
              </p>
              <GlassButton
                className="hcc"
                aria-pressed={hcc}
                onClick={() => toggle(!hcc)}
              >
                <Layers />
                HCC {hcc ? "on" : "off"}
              </GlassButton>
              {stats && (
                <article>
                  <h3>Last strategy · {stats.strategy}</h3>
                  <p>
                    {stats.tokensBefore} → {stats.tokensAfter} tokens (
                    {stats.compressionRatio}% saved)
                  </p>
                  {stats.retrievedCount != null && (
                    <p>
                      {stats.retrievedCount} retrieved · {stats.recentCount}{" "}
                      recent
                    </p>
                  )}
                  {stats.topRetrievedScores?.map((s, i) => (
                    <p key={i}>
                      {s.score} · {s.preview}
                    </p>
                  ))}
                  {stats.compressedMemorySnippet}
                </article>
              )}
              <button className="template" onClick={() => open("Context lab")}>
                <FlaskConical />
                Try the context lab
                <ArrowUpRight />
              </button>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
