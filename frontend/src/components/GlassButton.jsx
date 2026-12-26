import React, { useId, useRef, useEffect } from "react";
import "./glass.css";

// Red and green encode horizontal and vertical offsets along the curved rim.
function lens(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d"),
    map = ctx.createImageData(w, h);
  const radius = Math.min(w, h) / 2;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - Math.max(radius, Math.min(w - radius, x + 0.5)),
        dy = y + 0.5 - h / 2;
      const dist = Math.hypot(dx, dy);
      const edge = Math.max(0, 1 - (radius - dist) / 9);
      const bend = dist ? (-119 * Math.sin(edge * Math.PI * 0.8)) / dist : 0;
      const i = (y * w + x) * 4;
      map.data[i] = 128 + dx * bend;
      map.data[i + 1] = 128 + dy * bend;
      map.data[i + 3] = 255;
    }
  ctx.putImageData(map, 0, 0);
  return canvas.toDataURL();
}
export default function GlassButton({ className = "", children, ...props }) {
  const id = "lens" + useId().replace(/:/g, "");
  const btn = useRef(),
    image = useRef();
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = btn.current;
      if (w && h) image.current.setAttribute("href", lens(w, h));
    });
    observer.observe(btn.current);
    return () => observer.disconnect();
  }, []);
  function move(e) {
    const el = e.currentTarget;
    if (el.disabled || e.pointerType === "touch") return;
    const b = el.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width,
      y = (e.clientY - b.top) / b.height;
    el.style.setProperty("--light", 100 * x + "%");
    el.style.setProperty("--rx", (0.5 - y) * 18 + "deg");
    el.style.setProperty("--ry", (x - 0.5) * 12 + "deg");
  }
  return (
    <button
      {...props}
      ref={btn}
      className={className + " glass"}
      style={{ "--lens": "url(#" + id + ")" }}
      onPointerMove={move}
    >
      <svg className="lens" aria-hidden="true" focusable="false">
        <defs>
          <filter
            id={id}
            x="0"
            y="0"
            width="100%"
            height="100%"
            colorInterpolationFilters="sRGB"
          >
            <feImage
              ref={image}
              width="100%"
              height="100%"
              preserveAspectRatio="none"
              result="curve"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="curve"
              scale="16"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>
      {children}
    </button>
  );
}
