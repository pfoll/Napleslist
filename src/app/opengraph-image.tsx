import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt =
  "Naples List: Vetted Naples Home Services and Wednesday Homeowner Letter";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const LOGO_FILE = join(
  process.cwd(),
  "public/brand/naples-list-stacked-dark.png",
);

function loadLogoSrc(): string | null {
  try {
    return `data:image/png;base64,${readFileSync(LOGO_FILE).toString("base64")}`;
  } catch {
    return null;
  }
}

export default function OpenGraphImage() {
  const logoSrc = loadLogoSrc();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #0B3F4A 0%, #0E5664 100%)",
          color: "#F7F4EE",
          padding: "64px 72px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "28px",
          }}
        >
          {logoSrc ? <img src={logoSrc} width={168} height={167} alt="" /> : null}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <div
              style={{
                fontSize: 22,
                letterSpacing: "0.28em",
                color: "#FF6B6B",
                fontWeight: 700,
              }}
            >
              NAPLES, FLORIDA
            </div>
            <div
              style={{
                fontSize: 28,
                color: "#F7F4EE",
              }}
            >
              Vetted home services and the Wednesday homeowner letter
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
          <div
            style={{
              fontSize: 84,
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
              background: "#FF6B6B",
            }}
          />
          <div
            style={{
              fontSize: 34,
              lineHeight: 1.3,
              color: "#F7F4EE",
              maxWidth: "980px",
            }}
          >
            Trusted local pros for the people who keep a house here.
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
          <div style={{ color: "#FF6B6B" }}>Collier County home services</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
