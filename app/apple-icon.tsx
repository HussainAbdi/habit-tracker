import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// The calendar's 3-day streak badge scaled up: amber-400 circle, slate-950 check at 3/4 of the circle.
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#020617" }}>
        <div style={{ width: 144, height: 144, borderRadius: 72, background: "#fbbf24", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="108" height="108" viewBox="0 0 24 24" fill="none" stroke="#020617" strokeWidth="3">
            <path d="M4 13l4 4L19 7" />
          </svg>
        </div>
      </div>
    ),
    size
  );
}
