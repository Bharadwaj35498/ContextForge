import React, { useState } from "react";

function parseContent(text) {
  const parts = [];
  const re = /```(\w*)\n?([\s\S]*?)```/g;
  let last = 0, m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push({ type:"text", content: text.slice(last, m.index) });
    parts.push({ type:"code", lang: m[1]||"code", content: m[2].trim() });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ type:"text", content: text.slice(last) });
  return parts;
}

function CodeBlock({ lang, content }) {
  const [copied, setCopied] = useState(false);
  return (
    <div style={S.codeWrap}>
      <div style={S.codeHead}>
        <span style={S.codeLang}>{lang}</span>
        <button onClick={() => { navigator.clipboard.writeText(content); setCopied(true); setTimeout(()=>setCopied(false),2000); }} style={S.copyBtn}>
          {copied ? "✓ Copied" : "Copy"}
        </button>
      </div>
      <pre style={S.pre}><code style={{ color:"#c8d3f5" }}>{content}</code></pre>
    </div>
  );
}

function TextPart({ content }) {
  const parts = content.split(/(`[^`]+`|\*\*[^*]+\*\*)/);
  return (
    <p style={S.para}>{parts.map((p,i) => {
      if (p.startsWith("`")&&p.endsWith("`")) return <code key={i} style={S.inlineCode}>{p.slice(1,-1)}</code>;
      if (p.startsWith("**")&&p.endsWith("**")) return <strong key={i} style={{ color:"var(--text-1)" }}>{p.slice(2,-2)}</strong>;
      return <span key={i}>{p}</span>;
    })}</p>
  );
}

export default function ChatMessage({ role, content, index, contextMeta }) {
  const isUser = role === "user";
  const parts = parseContent(content);

  return (
    <div className="fade-up" style={{ ...S.row, justifyContent: isUser?"flex-end":"flex-start", animationDelay:`${Math.min(index*0.04, 0.3)}s` }}>
      {!isUser && <Avatar role="assistant" />}
      <div style={{ ...S.bubble, ...(isUser ? S.userBubble : S.aiBubble), maxWidth: isUser?"60%":"78%" }}>
        <div style={S.roleRow}>
          <span style={{ fontSize:9, fontWeight:700, letterSpacing:"0.12em", fontFamily:"var(--font-mono)", color: isUser?"var(--cyan)":"var(--green)" }}>
            {isUser ? "YOU" : "FORGE"}
          </span>
          {contextMeta && (
            <span style={S.metaChip}>
              {contextMeta.promptTokens ?? contextMeta.estimatedInputTokens} tk · {contextMeta.contextUsedPct}% ctx
            </span>
          )}
        </div>
        <div style={S.bodyWrap}>
          {parts.map((p,i) =>
            p.type==="code"
              ? <CodeBlock key={i} lang={p.lang} content={p.content} />
              : p.content.split("\n").map((line,j) =>
                  line.trim()
                    ? <TextPart key={`${i}-${j}`} content={line} />
                    : <div key={`${i}-${j}`} style={{ height:6 }} />
                )
          )}
        </div>
      </div>
      {isUser && <Avatar role="user" />}
    </div>
  );
}

function Avatar({ role }) {
  const isUser = role==="user";
  return (
    <div style={{ ...S.avatar, ...(isUser ? S.avatarUser : S.avatarAI), marginTop: 28, flexShrink:0 }}>
      {isUser ? "◈" : "⬡"}
    </div>
  );
}

const S = {
  row: { display:"flex", alignItems:"flex-start", gap:10, padding:"2px 0" },
  avatar: {
    width:30, height:30, borderRadius:"var(--radius-sm)",
    display:"flex", alignItems:"center", justifyContent:"center",
    fontSize:14, fontWeight:700, flexShrink:0,
  },
  avatarAI: {
    background:"rgba(0,255,157,0.08)", border:"1px solid rgba(0,255,157,0.25)",
    color:"var(--green)", boxShadow:"0 0 12px rgba(0,255,157,0.15)",
  },
  avatarUser: {
    background:"rgba(0,212,255,0.08)", border:"1px solid rgba(0,212,255,0.25)",
    color:"var(--cyan)", boxShadow:"0 0 12px rgba(0,212,255,0.15)",
  },
  bubble: {
    borderRadius:"var(--radius-lg)", padding:"12px 16px",
    display:"flex", flexDirection:"column", gap:8,
    backdropFilter:"blur(16px)", WebkitBackdropFilter:"blur(16px)",
  },
  userBubble: {
    background:"rgba(0,212,255,0.07)",
    border:"1px solid rgba(0,212,255,0.2)",
    borderBottomRightRadius:4,
    boxShadow:"0 4px 24px rgba(0,212,255,0.08)",
  },
  aiBubble: {
    background:"rgba(255,255,255,0.04)",
    border:"1px solid rgba(255,255,255,0.08)",
    borderLeft:"2px solid var(--green)",
    borderBottomLeftRadius:4,
    boxShadow:"0 4px 24px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.04)",
  },
  roleRow: { display:"flex", alignItems:"center", gap:10, marginBottom:2 },
  metaChip: {
    marginLeft:"auto", fontSize:9, color:"var(--text-3)",
    fontFamily:"var(--font-mono)", background:"var(--glass)",
    border:"1px solid var(--border)", borderRadius:4, padding:"1px 6px",
  },
  bodyWrap: { display:"flex", flexDirection:"column", gap:3 },
  para: { fontSize:13, lineHeight:1.75, color:"var(--text-2)", fontFamily:"var(--font-display)" },
  inlineCode: {
    background:"rgba(0,212,255,0.1)", color:"var(--cyan)",
    border:"1px solid rgba(0,212,255,0.2)", borderRadius:4,
    padding:"1px 5px", fontSize:11, fontFamily:"var(--font-mono)",
  },
  codeWrap: {
    background:"rgba(0,0,0,0.4)", border:"1px solid var(--border-2)",
    borderRadius:"var(--radius)", overflow:"hidden", margin:"4px 0",
  },
  codeHead: {
    display:"flex", justifyContent:"space-between", alignItems:"center",
    padding:"6px 12px", background:"rgba(255,255,255,0.03)",
    borderBottom:"1px solid var(--border)",
  },
  codeLang: { fontSize:9, color:"var(--cyan)", fontFamily:"var(--font-mono)", fontWeight:700, letterSpacing:"0.1em", textTransform:"uppercase" },
  copyBtn: {
    background:"none", border:"none", color:"var(--text-3)",
    fontSize:9, cursor:"pointer", fontFamily:"var(--font-mono)",
    letterSpacing:"0.06em", padding:"2px 4px", transition:"color 0.15s",
  },
  pre: { padding:"14px 16px", overflowX:"auto", fontSize:12, lineHeight:1.7, fontFamily:"var(--font-mono)" },
};
