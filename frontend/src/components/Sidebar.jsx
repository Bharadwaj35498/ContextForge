import React, { useState } from "react";

const MODELS = {
  "llama-3.3-70b": { label: "Llama 3.3 70B", ctx: "128k", speed: "FAST",  color: "#00ff9d", desc: "Best quality" },
  "llama-3.1-8b":  { label: "Llama 3.1 8B",  ctx: "128k", speed: "ULTRA", color: "#00d4ff", desc: "Fastest"     },
  "llama3-70b":    { label: "Llama 3 70B",    ctx: "8k",   speed: "MED",   color: "#ffb800", desc: "Compact ctx" },
};

function tilt(e) {
  const r = e.currentTarget.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width  - 0.5) * 14;
  const y = ((e.clientY - r.top)  / r.height - 0.5) * 14;
  e.currentTarget.style.transform = `perspective(600px) rotateY(${x}deg) rotateX(${-y}deg) translateZ(6px)`;
}
function resetTilt(e) {
  e.currentTarget.style.transform = "perspective(600px) rotateY(0deg) rotateX(0deg) translateZ(0)";
}

export default function Sidebar({
  apiKey, setApiKey, selectedModel, setSelectedModel,
  enableHCC, setEnableHCC, systemPrompt, setSystemPrompt,
  onClearChat, messageCount, byokMode,
}) {
  const [showKey,    setShowKey]    = useState(false);
  const [keyInput,   setKeyInput]   = useState(apiKey || "");
  const [showPrompt, setShowPrompt] = useState(false);
  const [hoveredModel, setHoveredModel] = useState(null);

  return (
    <aside style={S.sidebar}>
      {}
      <div style={S.logoWrap}>
        <div style={S.logoHex}>
          <svg width="36" height="36" viewBox="0 0 36 36">
            <polygon points="18,2 33,10 33,26 18,34 3,26 3,10"
              fill="none" stroke="#00d4ff" strokeWidth="1.5"
              style={{ filter:"drop-shadow(0 0 8px #00d4ff)" }}/>
            <polygon points="18,8 28,13.5 28,22.5 18,28 8,22.5 8,13.5"
              fill="rgba(0,212,255,0.08)" stroke="rgba(0,212,255,0.3)" strokeWidth="1"/>
            <circle cx="18" cy="18" r="3" fill="#00d4ff"
              style={{ filter:"drop-shadow(0 0 6px #00d4ff)" }}/>
          </svg>
        </div>
        <div>
          <div style={S.logoText}>Context<span style={{ color:"var(--cyan)" }}>Forge</span></div>
          <div style={S.logoSub}>Beyond YaRN · HCC v1.0</div>
        </div>
      </div>

      <div style={S.scrollArea}>
        {}
        {byokMode ? (
          <GlassSection title="GROQ API KEY" icon="🔑">
            <div style={S.keyRow}>
              <input
                type={showKey ? "text" : "password"}
                placeholder="gsk_..."
                value={keyInput}
                onChange={e => setKeyInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && setApiKey(keyInput.trim())}
                style={{ ...S.input, borderColor: apiKey ? "rgba(0,255,157,0.35)" : "var(--border-2)" }}
              />
              <button onClick={() => setShowKey(!showKey)} style={S.iconBtn}>{showKey ? "◉" : "◎"}</button>
            </div>
            <button
              onClick={() => setApiKey(keyInput.trim())}
              style={{ ...S.pill, ...(apiKey ? S.pillGreen : S.pillCyan) }}
            >
              {apiKey ? "✓  KEY SAVED" : "SAVE KEY"}
            </button>
            <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer" style={S.link}>
              ↗ Get free Groq key
            </a>
          </GlassSection>
        ) : (
          <GlassSection title="API KEY" icon="🔐">
            <div style={S.serverKey}>
              <span style={S.greenDot} />
              Server-managed · No key needed
            </div>
          </GlassSection>
        )}

        {}
        <GlassSection title="MODEL" icon="⚡">
          {Object.entries(MODELS).map(([key, m]) => (
            <div
              key={key}
              onMouseMove={tilt} onMouseLeave={resetTilt}
              onClick={() => setSelectedModel(key)}
              style={{
                ...S.modelCard,
                ...(selectedModel === key ? { ...S.modelCardActive, borderColor: m.color, boxShadow: `0 0 20px ${m.color}25, inset 0 0 20px ${m.color}06` } : {}),
                transition: "transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease",
              }}
            >
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                <span style={{ ...S.modelName, color: selectedModel===key ? m.color : "var(--text-1)" }}>{m.label}</span>
                {selectedModel === key && <span style={{ ...S.activeDot, background: m.color, boxShadow:`0 0 8px ${m.color}` }} />}
              </div>
              <div style={{ display:"flex", gap:6, alignItems:"center", marginTop:4 }}>
                <span style={{ ...S.tag, background:`${m.color}18`, color:m.color, border:`1px solid ${m.color}30` }}>{m.ctx}</span>
                <span style={{ ...S.tag, background:"var(--glass)", color:"var(--text-3)" }}>{m.speed}</span>
                <span style={S.modelDesc}>{m.desc}</span>
              </div>
            </div>
          ))}
        </GlassSection>

        {}
        <GlassSection title="HCC ENGINE" icon="🧠">
          <div style={S.hccRow}>
            <div style={{ flex:1 }}>
              <div style={S.hccTitle}>Hierarchical Compression</div>
              <div style={S.hccDesc}>RAG retrieval + semantic chunking</div>
            </div>
            <div onClick={() => setEnableHCC(!enableHCC)} style={{ ...S.toggleTrack, background: enableHCC ? "var(--cyan)" : "rgba(255,255,255,0.1)", boxShadow: enableHCC ? "var(--cyan-glow)" : "none" }}>
              <div style={{ ...S.toggleThumb, transform: enableHCC ? "translateX(16px)" : "translateX(2px)" }} />
            </div>
          </div>
          <div style={S.statsGrid}>
            {[
              ["STRATEGY", "TF-IDF RAG"],
              ["RECENCY",  "Last 6 msgs"],
              ["UTIL CAP", "82% context"],
              ["FALLBACK", "HCC → truncate"],
            ].map(([k,v]) => (
              <div key={k} style={S.statItem}>
                <div style={S.statKey}>{k}</div>
                <div style={S.statVal}>{v}</div>
              </div>
            ))}
          </div>
        </GlassSection>

        {}
        <GlassSection title="SYSTEM PROMPT" icon="✏️">
          <button onClick={() => setShowPrompt(!showPrompt)} style={S.toggleBtn}>
            {showPrompt ? "▲ Collapse" : "▼ Customize"}
          </button>
          {showPrompt && (
            <textarea value={systemPrompt} onChange={e => setSystemPrompt(e.target.value)}
              style={S.textarea} rows={4} />
          )}
        </GlassSection>

        {}
        <GlassSection title="SESSION" icon="📊">
          <div style={S.statsGrid}>
            {[
              ["MESSAGES",  messageCount],
              ["METHOD",    "RAG + HCC"],
              ["LAYER",     "Inference"],
              ["VS YARN",   "App-layer"],
            ].map(([k,v]) => (
              <div key={k} style={S.statItem}>
                <div style={S.statKey}>{k}</div>
                <div style={S.statVal}>{v}</div>
              </div>
            ))}
          </div>
          <button onClick={onClearChat} style={S.clearBtn}>
            ⟳  New Session
          </button>
        </GlassSection>
      </div>

      <div style={S.footer}>
        ContextForge · Nous Research inspired · MIT License
      </div>
    </aside>
  );
}

function GlassSection({ title, icon, children }) {
  return (
    <div style={S.section}>
      <div style={S.sectionHead}>
        <span style={S.sectionIcon}>{icon}</span>
        <span style={S.sectionTitle}>{title}</span>
      </div>
      <div style={{ display:"flex", flexDirection:"column", gap:8 }}>{children}</div>
    </div>
  );
}

const S = {
  sidebar: {
    width: 270, flexShrink:0,
    background: "rgba(6,6,18,0.85)",
    backdropFilter: "blur(32px)",
    WebkitBackdropFilter: "blur(32px)",
    borderRight: "1px solid var(--border)",
    display: "flex", flexDirection:"column",
    position: "relative", zIndex: 10,
  },
  logoWrap: {
    display:"flex", alignItems:"center", gap:12,
    padding:"20px 18px 16px",
    borderBottom:"1px solid var(--border)",
    flexShrink: 0,
  },
  logoHex: { animation: "logo-glow 3s ease-in-out infinite", flexShrink:0 },
  logoText: {
    fontFamily:"var(--font-display)", fontSize:17, fontWeight:800,
    letterSpacing:"-0.02em", color:"var(--text-1)", lineHeight:1.1,
  },
  logoSub: { fontSize:10, color:"var(--text-3)", letterSpacing:"0.06em", marginTop:2 },

  scrollArea: { flex:1, overflowY:"auto", overflowX:"hidden", padding:"12px 14px", display:"flex", flexDirection:"column", gap:12 },

  section: {
    background: "var(--glass)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding:"12px",
    display:"flex", flexDirection:"column", gap:10,
  },
  sectionHead: { display:"flex", alignItems:"center", gap:6 },
  sectionIcon: { fontSize:12 },
  sectionTitle: { fontSize:9, fontWeight:700, letterSpacing:"0.14em", color:"var(--text-3)", fontFamily:"var(--font-mono)" },

  keyRow: { display:"flex", gap:6 },
  input: {
    flex:1, background:"var(--glass)", border:"1px solid",
    borderRadius:"var(--radius-sm)", padding:"8px 10px",
    color:"var(--text-1)", fontFamily:"var(--font-mono)", fontSize:11, outline:"none",
    transition:"border-color 0.2s",
  },
  iconBtn: {
    background:"var(--glass)", border:"1px solid var(--border-2)",
    borderRadius:"var(--radius-sm)", color:"var(--text-2)",
    cursor:"pointer", padding:"0 10px", fontSize:14, flexShrink:0,
  },
  pill: {
    border:"1px solid", borderRadius:"var(--radius-sm)",
    fontFamily:"var(--font-mono)", fontSize:10, fontWeight:700,
    letterSpacing:"0.1em", padding:"7px 12px", cursor:"pointer",
    transition:"all 0.2s", width:"100%", textAlign:"center",
  },
  pillCyan: { background:"var(--cyan-dim)", borderColor:"var(--cyan)", color:"var(--cyan)" },
  pillGreen: { background:"var(--green-dim)", borderColor:"var(--green)", color:"var(--green)" },
  link: { fontSize:10, color:"var(--cyan-2)", textDecoration:"none", letterSpacing:"0.04em" },

  serverKey: {
    display:"flex", alignItems:"center", gap:8, fontSize:11,
    color:"var(--text-2)", padding:"6px 8px",
    background:"var(--green-dim)", border:"1px solid rgba(0,255,157,0.2)",
    borderRadius:"var(--radius-sm)",
  },
  greenDot: { width:7, height:7, borderRadius:"50%", background:"var(--green)", boxShadow:"0 0 8px var(--green)", display:"inline-block", flexShrink:0 },

  modelCard: {
    background:"var(--glass)", border:"1px solid var(--border-2)",
    borderRadius:"var(--radius)", padding:"10px 12px", cursor:"pointer",
    transformOrigin:"center center",
  },
  modelCardActive: { background:"rgba(14,14,32,0.9)" },
  modelName: { fontSize:12, fontWeight:600, fontFamily:"var(--font-display)" },
  activeDot: { width:7, height:7, borderRadius:"50%", flexShrink:0 },
  tag: { fontSize:9, padding:"2px 6px", borderRadius:4, fontWeight:700, letterSpacing:"0.06em", fontFamily:"var(--font-mono)" },
  modelDesc: { fontSize:9, color:"var(--text-3)", marginLeft:"auto" },

  hccRow: { display:"flex", alignItems:"flex-start", gap:10 },
  hccTitle: { fontSize:11, fontWeight:600, color:"var(--text-1)", marginBottom:2 },
  hccDesc: { fontSize:9, color:"var(--text-3)", lineHeight:1.4 },
  toggleTrack: {
    width:36, height:20, borderRadius:10, cursor:"pointer",
    position:"relative", flexShrink:0, marginTop:2,
    transition:"background 0.25s, box-shadow 0.25s",
  },
  toggleThumb: {
    position:"absolute", top:2, width:16, height:16,
    borderRadius:"50%", background:"#fff",
    transition:"transform 0.25s var(--ease-spring)",
    boxShadow:"0 1px 4px rgba(0,0,0,0.5)",
  },
  statsGrid: { display:"grid", gridTemplateColumns:"1fr 1fr", gap:6 },
  statItem: {
    background:"var(--glass)", border:"1px solid var(--border)",
    borderRadius:"var(--radius-sm)", padding:"7px 9px",
  },
  statKey: { fontSize:8, color:"var(--text-3)", letterSpacing:"0.1em", fontFamily:"var(--font-mono)", fontWeight:700 },
  statVal: { fontSize:10, color:"var(--text-2)", marginTop:2, fontFamily:"var(--font-mono)" },

  toggleBtn: {
    background:"var(--glass)", border:"1px solid var(--border-2)",
    borderRadius:"var(--radius-sm)", color:"var(--text-3)",
    fontFamily:"var(--font-display)", fontSize:11, cursor:"pointer",
    padding:"6px 10px", textAlign:"left", transition:"all 0.2s",
  },
  textarea: {
    background:"var(--glass)", border:"1px solid var(--border-2)",
    borderRadius:"var(--radius-sm)", padding:"10px",
    color:"var(--text-1)", fontFamily:"var(--font-mono)", fontSize:10,
    lineHeight:1.6, resize:"vertical", outline:"none", width:"100%",
  },

  clearBtn: {
    background:"rgba(255,68,102,0.08)", border:"1px solid rgba(255,68,102,0.25)",
    borderRadius:"var(--radius-sm)", color:"var(--red)",
    fontFamily:"var(--font-display)", fontSize:11, fontWeight:600,
    padding:"8px", cursor:"pointer", width:"100%", transition:"all 0.2s",
  },
  footer: {
    padding:"12px 16px", borderTop:"1px solid var(--border)",
    fontSize:9, color:"var(--text-3)", textAlign:"center",
    letterSpacing:"0.04em", flexShrink:0,
  },
};
