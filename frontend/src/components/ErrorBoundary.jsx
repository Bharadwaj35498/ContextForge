import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });

    console.error("[ContextForge ErrorBoundary]", error, errorInfo);
  }

  handleReset = () => {
    this.setState({ error: null, errorInfo: null });
  };

  render() {
    if (this.state.error) {
      return (
        <div style={styles.wrapper}>
          <div style={styles.box}>
            <div style={styles.icon}>⚠</div>
            <div style={styles.title}>RUNTIME ERROR</div>
            <div style={styles.message}>{this.state.error?.message || "An unexpected error occurred."}</div>
            {import.meta.env.DEV && this.state.errorInfo && (
              <pre style={styles.stack}>
                {this.state.errorInfo.componentStack}
              </pre>
            )}
            <div style={styles.actions}>
              <button onClick={this.handleReset} style={styles.retryBtn}>
                ⟳ RETRY
              </button>
              <button onClick={() => window.location.reload()} style={styles.reloadBtn}>
                RELOAD PAGE
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const styles = {
  wrapper: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: "100vh",
    background: "var(--bg-void)",
    padding: "20px",
  },
  box: {
    background: "var(--bg-panel)",
    border: "1px solid rgba(255,68,102,0.4)",
    borderTop: "3px solid var(--red)",
    borderRadius: "8px",
    padding: "32px",
    maxWidth: "520px",
    width: "100%",
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    alignItems: "flex-start",
  },
  icon: {
    fontSize: "28px",
    color: "var(--red)",
  },
  title: {
    fontFamily: "var(--font-display)",
    fontSize: "18px",
    fontWeight: 800,
    color: "var(--text-primary)",
    letterSpacing: "0.08em",
  },
  message: {
    fontFamily: "var(--font-mono)",
    fontSize: "12px",
    color: "var(--text-secondary)",
    lineHeight: 1.6,
    background: "var(--bg-elevated)",
    border: "1px solid var(--border)",
    borderRadius: "4px",
    padding: "10px 14px",
    width: "100%",
    wordBreak: "break-word",
  },
  stack: {
    fontFamily: "var(--font-mono)",
    fontSize: "10px",
    color: "var(--text-muted)",
    lineHeight: 1.5,
    overflowX: "auto",
    maxHeight: "150px",
    width: "100%",
  },
  actions: {
    display: "flex",
    gap: "10px",
  },
  retryBtn: {
    background: "var(--cyan-faint)",
    border: "1px solid var(--cyan)",
    borderRadius: "4px",
    color: "var(--cyan)",
    fontFamily: "var(--font-mono)",
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "0.1em",
    padding: "8px 16px",
    cursor: "pointer",
  },
  reloadBtn: {
    background: "none",
    border: "1px solid var(--border-bright)",
    borderRadius: "4px",
    color: "var(--text-secondary)",
    fontFamily: "var(--font-mono)",
    fontSize: "11px",
    letterSpacing: "0.1em",
    padding: "8px 16px",
    cursor: "pointer",
  },
};
