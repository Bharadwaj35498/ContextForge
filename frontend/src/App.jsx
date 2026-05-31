import React, { useState, useRef, useEffect, useCallback } from "react";
import Background    from "./components/Background.jsx";
import Sidebar       from "./components/Sidebar.jsx";
import ChatMessage   from "./components/ChatMessage.jsx";
import ContextBar    from "./components/ContextBar.jsx";
import { useServerConfig, sendChatMessage } from "./hooks/useApi.js";

const DEFAULT_SYS = "You are ContextForge AI — a highly capable assistant powered by Hierarchical Context Compression (HCC) and RAG memory. Be precise, technical, and direct.";
const HINTS = [
  "Explain the NTK-by-parts interpolation from the YaRN paper...",
  "Help me implement a transformer attention layer in PyTorch...",
  "What's the difference between RoPE and ALiBi positional encodings?",
  "Paste your codebase here — I can handle long contexts...",
];
const FEATURES = [
  { icon:"◈", label:"RAG Memory",    desc:"TF-IDF retrieval — lossless context from any depth" },
  { icon:"⬡", label:"128k Context",  desc:"Full Llama 3.3 window with intelligent utilization" },
  { icon:"⟳", label:"Beyond YaRN",   desc:"Inference-layer vs model-layer RoPE interpolation"  },
  { icon:"⚡", label:"Free via Groq", desc:"Fastest LLM inference available, zero cost"         },
];

export default function App() {
  const { config: srv, loading: cfgLoading } = useServerConfig();
  const [messages,       setMessages]       = useState([]);
  const [input,          setInput]          = useState("");
  const [loading,        setLoading]        = useState(false);
  const [apiKey,         setApiKey]         = useState(() => localStorage.getItem("cf_groq_key")||"");
  const [selectedModel,  setSelectedModel]  = useState("llama-3.3-70b");
  const [enableHCC,      setEnableHCC]      = useState(true);
  const [systemPrompt,   setSystemPrompt]   = useState(DEFAULT_SYS);
  const [contextMeta,    setContextMeta]    = useState(null);
  const [memoryStats,    setMemoryStats]    = useState(null);
  const [error,          setError]          = useState(null);

  const endRef     = useRef(null);
  const taRef      = useRef(null);
  const sessionRef = useRef(localStorage.getItem("cf_sid") || (() => {
    const id = `s_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
    localStorage.setItem("cf_sid", id); return id;
  })());
  const hintIdx = useRef(Math.floor(Math.random()*HINTS.length));

  const byokMode = srv?.byokMode ?? true;

  useEffect(() => { if (apiKey) localStorage.setItem("cf_groq_key", apiKey); }, [apiKey]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior:"smooth" }); }, [messages, loading]);

  const onInput = e => {
    setInput(e.target.value);
    if (taRef.current) { taRef.current.style.height="auto"; taRef.current.style.height=Math.min(taRef.current.scrollHeight,160)+"px"; }
  };

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || loading) return;
    if (byokMode && !apiKey) { setError("Add your Groq API key in the sidebar first."); return; }
    setError(null);
    const newMsgs = [...messages, { role:"user", content:text }];
    setMessages(newMsgs);
    setInput(""); if (taRef.current) taRef.current.style.height="auto";
    setLoading(true);
    try {
      const data = await sendChatMessage({ messages:newMsgs, model:selectedModel, systemPrompt, enableHCC, apiKey:byokMode?apiKey:undefined, sessionId:sessionRef.current });
      setMessages(p => [...p, data.message]);
      setContextMeta(data.contextMeta);
      setMemoryStats(data.memoryStats);
    } catch(e) {
      setError(e.name==="TimeoutError" ? "Request timed out — try again." : e.message);
    } finally { setLoading(false); }
  }, [input, loading, apiKey, messages, selectedModel, systemPrompt, enableHCC, byokMode]);

  const onKey = e => { if (e.key==="Enter"&&!e.shiftKey) { e.preventDefault(); send(); } };
  const clear = () => { setMessages([]); setContextMeta(null); setMemoryStats(null); setError(null); };

  const modelLabel = { "llama-3.3-70b":"Llama 3.3 70B", "llama-3.1-8b":"Llama 3.1 8B", "llama3-70b":"Llama 3 70B" }[selectedModel];

  if (cfgLoading) return (
    <div style={{ display:"flex",height:"100vh",alignItems:"center",justifyContent:"center",background:"var(--void)" }}>
      <Background />
      <div style={{ position:"relative",zIndex:1,display:"flex",alignItems:"center",gap:12,color:"var(--text-3)",fontFamily:"var(--font-mono)",fontSize:12 }}>
        <div style={{ width:20,height:20,border:"2px solid var(--cyan)",borderTopColor:"transparent",borderRadius:"50%",animation:"spin-slow 0.8s linear infinite" }} />
        INITIALIZING CONTEXTFORGE...
      </div>
    </div>
  );

  return (
    <div style={S.root}>
      <Background />
      <Sidebar
        apiKey={apiKey} setApiKey={setApiKey}
        selectedModel={selectedModel} setSelectedModel={setSelectedModel}
        enableHCC={enableHCC} setEnableHCC={setEnableHCC}
        systemPrompt={systemPrompt} setSystemPrompt={setSystemPrompt}
        onClearChat={clear} messageCount={messages.length} byokMode={byokMode}
      />
      <main style={S.main}>

        {}
        <div style={S.topBar}>
          <div style={{ display:"flex", alignItems:"baseline", gap:12 }}>
            <span style={S.topTitle}>Chat Interface</span>
            <span style={S.topSub}>HCC {enableHCC?"ON":"OFF"} · {byokMode?"BYOK":"SERVER-KEY"}</span>
          </div>
          <div style={{ display:"flex", gap:8 }}>
            <Pill label={byokMode?(apiKey?"KEY ✓":"NO KEY"):"SERVER-KEY"} active={!byokMode||!!apiKey} color="var(--green)" />
            <Pill label="HCC"    active={enableHCC} color="var(--purple)" />
            <Pill label={modelLabel} active color="var(--cyan)" />
          </div>
        </div>

        {}
        <div style={S.msgsArea}>
          {messages.length===0 ? (
            <EmptyState byokMode={byokMode} hasKey={!!apiKey} features={FEATURES} />
          ) : (
            <div style={S.msgList}>
              {messages.map((m,i)=>(
                <ChatMessage key={i} role={m.role} content={m.content} index={i}
                  contextMeta={i===messages.length-1&&m.role==="assistant"?contextMeta:null} />
              ))}
              {loading && <TypingIndicator />}
              <div ref={endRef} />
            </div>
          )}
        </div>

        {}
        {error && (
          <div style={S.err}>
            <span style={{ color:"var(--red)", fontWeight:700 }}>✕  </span>{error}
            <button onClick={()=>setError(null)} style={S.errX}>✕</button>
          </div>
        )}

        {}
        {(contextMeta||messages.length>0) && (
          <ContextBar contextMeta={contextMeta} memoryStats={memoryStats} model={modelLabel} />
        )}

        {}
        <div style={S.inputArea}>
          <div style={S.inputBox}>
            <span style={S.prompt}>›</span>
            <textarea ref={taRef} value={input} onChange={onInput} onKeyDown={onKey}
              placeholder={HINTS[hintIdx.current]} style={S.ta} rows={1} disabled={loading} />
            <button onClick={send} disabled={loading||!input.trim()}
              style={{ ...S.sendBtn, opacity:loading||!input.trim()?0.3:1, cursor:loading||!input.trim()?"not-allowed":"pointer" }}>
              {loading ? <Spinner /> : <span style={{ fontSize:18 }}>⟶</span>}
            </button>
          </div>
          <div style={S.hint}>ENTER send · SHIFT+ENTER newline · RAG auto-manages context</div>
        </div>
      </main>
    </div>
  );
}

function Pill({ label, active, color="var(--green)" }) {
  return (
    <div style={{
      display:"flex", alignItems:"center", gap:5, padding:"4px 10px",
      background: active?`${color}12`:"rgba(255,255,255,0.03)",
      border:`1px solid ${active?color:"var(--border)"}`,
      borderRadius:6, fontSize:9, fontFamily:"var(--font-mono)",
      color: active?color:"var(--text-3)", fontWeight:700, letterSpacing:"0.08em",
    }}>
      <span style={{ width:5,height:5,borderRadius:"50%",background:active?color:"var(--text-3)",display:"inline-block",boxShadow:active?`0 0 6px ${color}`:"none",animation:active?"pulse-ring 2s infinite":"none" }} />
      {label}
    </div>
  );
}

function EmptyState({ byokMode, hasKey, features }) {
  return (
    <div style={{ display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",height:"100%",gap:40,padding:24 }}>
      <div style={{ textAlign:"center" }}>
        <div style={{ fontSize:56,marginBottom:12,filter:"drop-shadow(0 0 24px var(--cyan))",animation:"logo-glow 3s ease-in-out infinite",lineHeight:1 }}>⬡</div>
        <h1 style={{ fontFamily:"var(--font-display)",fontSize:36,fontWeight:900,letterSpacing:"-0.03em",background:"linear-gradient(135deg,#fff 0%,var(--cyan) 60%,var(--purple) 100%)",WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent",lineHeight:1 }}>
          ContextForge
        </h1>
        <p style={{ fontSize:11,color:"var(--text-3)",letterSpacing:"0.15em",marginTop:8,fontFamily:"var(--font-mono)" }}>
          HIERARCHICAL CONTEXT COMPRESSION · BEYOND YARN
        </p>
      </div>

      <div style={{ display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:12,maxWidth:540,width:"100%" }}>
        {features.map((f,i)=>(
          <div key={i}
            onMouseMove={e=>{const r=e.currentTarget.getBoundingClientRect();const x=((e.clientX-r.left)/r.width-0.5)*12;const y=((e.clientY-r.top)/r.height-0.5)*12;e.currentTarget.style.transform=`perspective(500px) rotateY(${x}deg) rotateX(${-y}deg) translateZ(8px)`;e.currentTarget.style.boxShadow=`0 8px 32px rgba(0,0,0,0.4), 0 0 0 1px rgba(0,212,255,0.15)`;}}
            onMouseLeave={e=>{e.currentTarget.style.transform="";e.currentTarget.style.boxShadow="";}}
            style={{ background:"var(--panel)",border:"1px solid var(--border-2)",borderRadius:"var(--radius-lg)",padding:"18px",display:"flex",flexDirection:"column",gap:8,transition:"transform 0.2s ease,box-shadow 0.2s ease",cursor:"default",backdropFilter:"blur(16px)" }}>
            <span style={{ fontSize:22,filter:"drop-shadow(0 0 8px var(--cyan))" }}>{f.icon}</span>
            <div style={{ fontWeight:700,fontSize:13,color:"var(--text-1)" }}>{f.label}</div>
            <div style={{ fontSize:11,color:"var(--text-3)",lineHeight:1.5 }}>{f.desc}</div>
          </div>
        ))}
      </div>

      {byokMode && !hasKey && (
        <div style={{ fontSize:11,color:"var(--amber)",border:"1px dashed rgba(255,184,0,0.3)",borderRadius:"var(--radius)",padding:"10px 20px",textAlign:"center",backdropFilter:"blur(8px)",background:"rgba(255,184,0,0.04)" }}>
          ← Add your free Groq API key in the sidebar to begin
        </div>
      )}
    </div>
  );
}

function TypingIndicator() {
  return (
    <div style={{ display:"flex",alignItems:"flex-start",gap:10 }}>
      <div style={{ width:30,height:30,borderRadius:8,background:"rgba(0,255,157,0.08)",border:"1px solid rgba(0,255,157,0.25)",display:"flex",alignItems:"center",justifyContent:"center",color:"var(--green)",fontSize:14,marginTop:28,boxShadow:"0 0 12px rgba(0,255,157,0.15)" }}>⬡</div>
      <div style={{ background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",borderLeft:"2px solid var(--green)",borderRadius:"var(--radius-lg)",borderBottomLeftRadius:4,padding:"12px 16px",backdropFilter:"blur(16px)" }}>
        <div style={{ fontSize:9,color:"var(--green)",fontWeight:700,letterSpacing:"0.12em",fontFamily:"var(--font-mono)",marginBottom:8 }}>FORGE</div>
        <div style={{ display:"flex",gap:5 }}>
          {[0,1,2].map(i=><div key={i} style={{ width:7,height:7,borderRadius:"50%",background:"var(--cyan)",animation:`blink-dot 1.4s ${i*0.2}s infinite`,boxShadow:"0 0 6px var(--cyan)" }} />)}
        </div>
      </div>
    </div>
  );
}

function Spinner() {
  return <div style={{ width:16,height:16,border:"2px solid rgba(255,255,255,0.2)",borderTopColor:"var(--void)",borderRadius:"50%",animation:"spin-slow 0.7s linear infinite" }} />;
}

const S = {
  root:     { display:"flex", height:"100vh", overflow:"hidden", position:"relative" },
  main:     { flex:1, display:"flex", flexDirection:"column", overflow:"hidden", position:"relative", zIndex:1 },
  topBar:   { display:"flex",alignItems:"center",justifyContent:"space-between",padding:"12px 24px",borderBottom:"1px solid var(--border)",background:"rgba(6,6,18,0.8)",backdropFilter:"blur(20px)",WebkitBackdropFilter:"blur(20px)",flexShrink:0 },
  topTitle: { fontFamily:"var(--font-display)",fontSize:13,fontWeight:700,letterSpacing:"0.02em" },
  topSub:   { fontSize:10,color:"var(--text-3)",letterSpacing:"0.08em",fontFamily:"var(--font-mono)" },
  msgsArea: { flex:1, overflowY:"auto", padding:"24px" },
  msgList:  { display:"flex",flexDirection:"column",gap:16,maxWidth:920,margin:"0 auto" },
  err:      { background:"rgba(255,68,102,0.07)",border:"1px solid rgba(255,68,102,0.25)",borderLeft:"3px solid var(--red)",padding:"9px 16px",fontSize:12,color:"var(--text-2)",display:"flex",alignItems:"center",gap:8,flexShrink:0,margin:"0 24px 8px",borderRadius:"var(--radius-sm)" },
  errX:     { background:"none",border:"none",color:"var(--text-3)",cursor:"pointer",marginLeft:"auto",fontSize:12,padding:"2px 4px" },
  inputArea:{ padding:"16px 24px",borderTop:"1px solid var(--border)",background:"rgba(6,6,18,0.85)",backdropFilter:"blur(20px)",WebkitBackdropFilter:"blur(20px)",flexShrink:0 },
  inputBox: { display:"flex",alignItems:"flex-end",gap:12,background:"rgba(255,255,255,0.04)",border:"1px solid var(--border-2)",borderRadius:"var(--radius-lg)",padding:"12px 16px",transition:"border-color 0.2s,box-shadow 0.2s",boxShadow:"0 4px 24px rgba(0,0,0,0.3)" },
  prompt:   { color:"var(--cyan)",fontSize:18,fontFamily:"var(--font-mono)",lineHeight:1,paddingBottom:3,userSelect:"none",filter:"drop-shadow(0 0 6px var(--cyan))" },
  ta:       { flex:1,background:"none",border:"none",outline:"none",color:"var(--text-1)",fontFamily:"var(--font-display)",fontSize:14,lineHeight:"1.6",resize:"none",overflowY:"auto",maxHeight:160 },
  sendBtn:  { background:"linear-gradient(135deg,var(--cyan),#0099cc)",border:"none",borderRadius:"var(--radius)",color:"var(--void)",width:40,height:40,display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.2s",flexShrink:0,fontWeight:700,boxShadow:"0 4px 16px rgba(0,212,255,0.3)" },
  hint:     { fontSize:9,color:"var(--text-3)",letterSpacing:"0.06em",marginTop:8,textAlign:"center",fontFamily:"var(--font-mono)" },
};
