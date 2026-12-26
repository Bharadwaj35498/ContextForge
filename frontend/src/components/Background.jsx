import React, { useEffect, useRef } from "react";

// Two overlapping grids of points form a valley under the composer.
export default function Background() {
  const ref = useRef();
  useEffect(() => {
    const canvas = ref.current;
    function draw() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        d = Math.min(devicePixelRatio, 2);
      canvas.width = w * d;
      canvas.height = h * d;
      const ctx = canvas.getContext("2d");
      ctx.scale(d, d);
      for (let layer = 0; layer < 2; layer++) {
        for (let row = 0; row < 66; row++) {
          const t = row / 65;
          for (let i = -30; i < w + 30; i += 5.8) {
            const x = i + 22 * t,
              u = x / w;
            const wave = Math.sin(6.4 * u - 1.74 + 2 * t + layer * 0.9);
            const y =
              h *
              (0.4 +
                0.49 * t +
                0.22 * wave +
                0.066 * Math.sin(13 * u + 4 * t + layer * 2) +
                0.08 * layer);
            ctx.fillStyle =
              "rgba(" +
              (layer ? "64,153,254," : "35,98,255,") +
              (1 - t * 0.86) * (0.21 + 0.36 * Math.abs(2 * u - 1)) +
              ")";
            ctx.beginPath();
            ctx.arc(x, y, 0.81 + 0.37 * t, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);
  return <canvas ref={ref} aria-hidden="true" />;
}
