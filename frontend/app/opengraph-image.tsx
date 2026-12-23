import { ImageResponse } from "next/og";

export const alt = "Hiatus: find what hasn't been studied yet";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  const rows = Array.from({ length: 30 }, (_, i) => i);
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#e8e5e0", color: "#211417" }}>
      {rows.map((i) => {
        const inside = i > 5 && i < 24;
        const cut = 90 + ((i * 37) % 60);
        return (
          <div key={i} style={{ position: "absolute", top: 12 + i * 21, left: 0, width: 1200, display: "flex", justifyContent: "space-between" }}>
            <div style={{ height: 2, width: inside ? cut : 600, background: i % 7 === 3 ? "#7c2a33" : "#a89f9c" }} />
            <div style={{ height: 2, width: inside ? 180 - cut : 600, background: "#a89f9c" }} />
          </div>
        );
      })}
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", paddingLeft: 180, width: 1050 }}>
        <div style={{ fontSize: 100, lineHeight: 1, letterSpacing: "-0.04em" }}>Find what hasn’t been studied yet.</div>
        <div style={{ fontSize: 34, marginTop: 30, color: "#7c2a33" }}>Hiatus</div>
      </div>
    </div>,
    size,
  );
}
