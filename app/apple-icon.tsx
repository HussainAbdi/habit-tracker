import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// A calendar day with a gold streak checkmark, drawn like the app's day cells.
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#020617", position: "relative" }}>
        <div
          style={{
            position: "absolute", left: 30, top: 46, width: 104, height: 104, borderRadius: 52,
            background: "#1e293b", display: "flex", alignItems: "center", justifyContent: "center",
            color: "#e2e8f0", fontSize: 52, fontWeight: 700,
          }}
        >
          3
        </div>
        <div
          style={{
            position: "absolute", left: 100, top: 22, width: 60, height: 60, borderRadius: 30,
            background: "#fbbf24", display: "flex", alignItems: "center", justifyContent: "center",
            border: "5px solid #020617",
          }}
        >
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#020617" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 13l4 4L19 7" />
          </svg>
        </div>
      </div>
    ),
    size
  );
}
