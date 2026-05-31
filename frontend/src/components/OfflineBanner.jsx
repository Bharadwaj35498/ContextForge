import { useState, useEffect } from "react";

export default function OfflineBanner() {
  const [online, setOnline] = useState(navigator.onLine);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      // Show "back online" briefly then hide
      setVisible(true);
      setTimeout(() => setVisible(false), 3000);
    };
    const onOffline = () => {
      setOnline(false);
      setVisible(true);
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      style={{
        ...styles.banner,
        background: online ? "rgba(0,255,157,0.08)" : "rgba(255,184,0,0.08)",
        borderColor: online ? "rgba(0,255,157,0.3)" : "rgba(255,184,0,0.3)",
        color: online ? "var(--green)" : "var(--amber)",
      }}
    >
      <span style={styles.dot(online)} />
      {online ? "Connection restored" : "No internet connection — messages will fail"}
    </div>
  );
}

const styles = {
  banner: {
    position: "fixed",
    top: 12,
    left: "50%",
    transform: "translateX(-50%)",
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "7px 16px",
    borderRadius: "20px",
    border: "1px solid",
    fontSize: "11px",
    fontFamily: "var(--font-mono)",
    letterSpacing: "0.05em",
    zIndex: 9999,
    backdropFilter: "blur(8px)",
    boxShadow: "0 4px 20px rgba(0,0,0,0.4)",
    animation: "fadeSlideUp 0.3s ease",
  },
  dot: (online) => ({
    width: 6,
    height: 6,
    borderRadius: "50%",
    background: online ? "var(--green)" : "var(--amber)",
    display: "inline-block",
    flexShrink: 0,
  }),
};
