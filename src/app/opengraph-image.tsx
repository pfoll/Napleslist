import { ImageResponse } from "next/og";

export const alt =
  "Naples List: Vetted Naples Home Services and Wednesday Homeowner Letter";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #0F2D3A 0%, #133A4A 100%)",
          color: "#F7F4EE",
          padding: "72px 80px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
          }}
        >
          <div
            style={{
              width: "18px",
              height: "18px",
              borderRadius: "999px",
              background: "#C8A86B",
            }}
          />
          <div
            style={{
              fontSize: 22,
              letterSpacing: "0.28em",
              color: "#C8A86B",
              fontWeight: 700,
            }}
          >
            NAPLES, FLORIDA
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
          <div
            style={{
              fontSize: 92,
              lineHeight: 0.95,
              fontWeight: 700,
              letterSpacing: "-0.04em",
            }}
          >
            NAPLES LIST
          </div>
          <div
            style={{
              width: "180px",
              height: "6px",
              background: "#C8A86B",
            }}
          />
          <div
            style={{
              fontSize: 36,
              lineHeight: 1.3,
              color: "#F7F4EE",
              maxWidth: "920px",
            }}
          >
            Vetted Naples Home Services & Wednesday Homeowner Letter
          </div>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            color: "#F7F4EE",
            fontSize: 24,
          }}
        >
          <div>napleslist.com</div>
          <div style={{ color: "#C8A86B" }}>Coastal editorial directory</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
