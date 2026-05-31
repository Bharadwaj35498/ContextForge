export default function Background() {
  return (
    <div style={styles.root}>
      {}
      <div style={styles.grid} />

      {}
      <div style={{ ...styles.orb, ...styles.orb1 }} />
      <div style={{ ...styles.orb, ...styles.orb2 }} />
      <div style={{ ...styles.orb, ...styles.orb3 }} />
      <div style={{ ...styles.orb, ...styles.orb4 }} />

      {}
      <div style={styles.vignette} />
    </div>
  );
}

const styles = {
  root: {
    position: "fixed", inset: 0, zIndex: 0,
    background: "radial-gradient(ellipse at 20% 50%, #07071a 0%, #03030a 60%)",
    overflow: "hidden",
    pointerEvents: "none",
  },
  grid: {
    position: "absolute", inset: 0,
    backgroundImage: `
      linear-gradient(rgba(0,212,255,0.03) 1px, transparent 1px),
      linear-gradient(90deg, rgba(0,212,255,0.03) 1px, transparent 1px)
    `,
    backgroundSize: "60px 60px",
    maskImage: "radial-gradient(ellipse at center, rgba(0,0,0,0.6) 0%, transparent 75%)",
  },
  orb: {
    position: "absolute",
    borderRadius: "50%",
    filter: "blur(80px)",
    opacity: 0.55,
  },
  orb1: {
    width: 600, height: 600,
    top: "-15%", left: "-10%",
    background: "radial-gradient(circle, rgba(0,212,255,0.25) 0%, transparent 70%)",
    animation: "orb-1 18s ease-in-out infinite",
  },
  orb2: {
    width: 700, height: 700,
    bottom: "-20%", right: "-15%",
    background: "radial-gradient(circle, rgba(168,85,247,0.22) 0%, transparent 70%)",
    animation: "orb-2 22s ease-in-out infinite",
  },
  orb3: {
    width: 400, height: 400,
    top: "40%", left: "40%",
    background: "radial-gradient(circle, rgba(0,255,157,0.1) 0%, transparent 70%)",
    animation: "orb-3 28s ease-in-out infinite",
  },
  orb4: {
    width: 300, height: 300,
    top: "10%", right: "25%",
    background: "radial-gradient(circle, rgba(0,212,255,0.12) 0%, transparent 70%)",
    animation: "orb-1 14s ease-in-out infinite reverse",
  },
  vignette: {
    position: "absolute", inset: 0,
    background: "radial-gradient(ellipse at center, transparent 40%, rgba(3,3,10,0.85) 100%)",
  },
};
