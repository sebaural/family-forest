import { ImageResponse } from "next/og";

// Link previews (WhatsApp, Facebook, Pinterest…) show this. It's the same for
// every tree, so a shared link never reveals whose family it is.
export const alt = "Join our family tree on FamilyForest";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 28,
        background: "linear-gradient(135deg, #052e1f 0%, #0b1712 60%, #10291c 100%)",
        color: "#ecfdf5",
        fontFamily: "sans-serif",
      }}
    >
      <svg width="140" height="140" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="1.4">
        <circle cx="12" cy="5" r="2.5" />
        <circle cx="6" cy="17" r="2.5" />
        <circle cx="18" cy="17" r="2.5" />
        <path d="M12 7.5v4M12 11.5H6v3M12 11.5h6v3" />
      </svg>
      <div style={{ fontSize: 72, fontWeight: 700 }}>Join our family tree</div>
      <div style={{ fontSize: 36, color: "#a7f3d0" }}>on FamilyForest</div>
    </div>,
    size,
  );
}
