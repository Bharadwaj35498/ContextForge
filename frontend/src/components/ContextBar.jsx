import React from "react";

const STRAT = {
  rag:                { color:"#00d4ff", icon:"◈", label:"RAG MEMORY"  },
  "hcc-summarization":{ color:"#a855f7", icon:"⟳", label:"HCC"         },
  truncation:         { color:"#ff4466", icon:"⚠", label:"TRUNCATED"   },
};

export default function ContextBar({ contextMeta, memoryStats, model }) {
  const pct   = contextMeta?.contextUsedPct ?? 0;
  const limit = contextMeta?.contextLimit   ?? 128000;
  const used  = contextMeta?.promptTokens   ?? contextMeta?.estimatedInputTokens ?? 0;
  const strat = memoryStats ? STRAT[memoryStats.strategy] ?? STRAT.rag : null;
  const zone  = pct < 60 ? "safe" : pct < 85 ? "warn" : "critical";
  const barColor = zone==="safe" ? "#00ff9d" : zone==="warn" ? "#ffb800" : "#ff4466";

  return (
    <div style={S.wrap}>
      <div style={S.top}>
        <div style={S.left}>
          <div style={{ ...S.dot, background: "#00ff9d", boxShadow:"0 0 6px #00ff9d" }} />
          <span style={S.modelLabel}>{model || "—"}</span>
          {strat && (
            <div style={{ ...S.stratChip, color:strat.color, borderColor:`${strat.color}40`, background:`${strat.color}10` }}>
              {strat.icon} {strat.label}
            </div>
          )}
        </div>
        <div style={S.right}>
          <Num label="USED"  val={`${used.toLocaleString()} tk`} color={barColor} />
          <Num label="LIMIT" val={`${(limit/1000).toFixed(0)}k`} />
          <Num label="FILL"  val={`${pct.toFixed(1)}%`} color={barColor} />
          {memoryStats && <Num label="SAVED" val={`${memoryStats.compressionRatio}%`} color={strat?.color} />}
          {contextMeta?.completionTokens && <Num label="OUT" val={`${contextMeta.completionTokens} tk`} />}
        </div>
      </div>

      {}
      <div style={S.track}>
        {memoryStats?.tokensBefore > 0 && (
          <div style={{ ...S.savedBar, width:`${Math.min(((memoryStats.tokensBefore-memoryStats.tokensAfter)/limit)*100,100)}%`, background:`${strat?.color}30`, borderRight:`1px solid ${strat?.color}60` }} />
        )}
        <div style={{ ...S.fillBar, width:`${Math.min(pct,100)}%`, background:`linear-gradient(90deg, ${barColor}80, ${barColor})`, boxShadow:`0 0 12px ${barColor}50` }} />
        <div style={{ ...S.mark, left:"60%" }} />
        <div style={{ ...S.mark, left:"85%" }} />
      </div>

      {}
      {memoryStats?.strategy==="rag" && (
        <div style={{ ...S.detail, borderColor:"rgba(0,212,255,0.2)", background:"rgba(0,212,255,0.04)" }}>
          <span style={{ color:"#00d4ff", fontWeight:700, fontSize:9, letterSpacing:"0.1em" }}>◈ RAG ACTIVE</span>
          <span style={S.detailText}>
            {memoryStats.retrievedCount} retrieved · {memoryStats.recentCount} recent · {memoryStats.storeSize} indexed ·{" "}
            {memoryStats.tokensBefore.toLocaleString()} → {memoryStats.tokensAfter.toLocaleString()} tk · lossless
          </span>
          {memoryStats.topRetrievedScores?.length > 0 && (
            <div style={S.scores}>
              {memoryStats.topRetrievedScores.map((r,i)=>(
                <span key={i} style={S.scoreChip}>
                  <span style={{ color:"#00d4ff" }}>[{r.role[0].toUpperCase()}]</span> {r.score} · "{r.preview}"
                </span>
              ))}
            </div>
          )}
        </div>
      )}
      {memoryStats?.strategy==="hcc-summarization" && (
        <div style={{ ...S.detail, borderColor:"rgba(168,85,247,0.2)", background:"rgba(168,85,247,0.04)" }}>
          <span style={{ color:"#a855f7", fontWeight:700, fontSize:9, letterSpacing:"0.1em" }}>⟳ HCC FALLBACK</span>
          <span style={S.detailText}>{memoryStats.tokensBefore?.toLocaleString()} → {memoryStats.tokensAfter?.toLocaleString()} tk · {memoryStats.compressionRatio}% reduction · lossy</span>
        </div>
      )}
    </div>
  );
}

function Num({ label, val, color = "var(--text-3)" }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:1, alignItems:"flex-end" }}>
      <span style={{ fontSize:7, letterSpacing:"0.1em", color:"var(--text-3)", fontFamily:"var(--font-mono)", fontWeight:700 }}>{label}</span>
      <span style={{ fontSize:11, fontFamily:"var(--font-mono)", fontWeight:700, color }}>{val}</span>
    </div>
  );
}

const S = {
  wrap: {
    background:"rgba(6,6,18,0.9)", backdropFilter:"blur(20px)", WebkitBackdropFilter:"blur(20px)",
    borderTop:"1px solid var(--border)", padding:"10px 20px",
    display:"flex", flexDirection:"column", gap:8, flexShrink:0, position:"relative", zIndex:5,
  },
  top:  { display:"flex", alignItems:"center", justifyContent:"space-between" },
  left: { display:"flex", alignItems:"center", gap:8 },
  right:{ display:"flex", gap:16, alignItems:"center" },
  dot:  { width:7, height:7, borderRadius:"50%", flexShrink:0 },
  modelLabel: { fontSize:11, color:"var(--text-2)", fontFamily:"var(--font-mono)", fontWeight:500 },
  stratChip: {
    fontSize:9, fontWeight:700, letterSpacing:"0.08em", fontFamily:"var(--font-mono)",
    border:"1px solid", borderRadius:4, padding:"2px 7px",
  },
  track: { height:5, background:"rgba(255,255,255,0.05)", borderRadius:3, overflow:"hidden", position:"relative" },
  savedBar: { position:"absolute", top:0, left:0, height:"100%", transition:"width 0.5s" },
  fillBar:  { position:"absolute", top:0, left:0, height:"100%", borderRadius:3, transition:"width 0.5s" },
  mark:     { position:"absolute", top:0, width:1, height:"100%", background:"rgba(255,255,255,0.08)" },
  detail: {
    border:"1px solid", borderRadius:"var(--radius-sm)", padding:"6px 10px",
    display:"flex", flexDirection:"column", gap:3,
  },
  detailText: { fontSize:9, color:"var(--text-3)", fontFamily:"var(--font-mono)" },
  scores: { display:"flex", gap:6, flexWrap:"wrap", marginTop:2 },
  scoreChip: { fontSize:9, color:"var(--text-3)", fontFamily:"var(--font-mono)", background:"var(--glass)", border:"1px solid var(--border)", borderRadius:3, padding:"1px 5px", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", maxWidth:260 },
};
