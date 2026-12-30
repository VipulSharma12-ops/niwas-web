import { ImageResponse } from "next/og";

export const alt = "Nivas — Verified Homes & Compatible Flatmates in India";
export const size = {
  width: 1200,
  height: 630,
};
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
          padding: "64px 72px",
          backgroundColor: "#ece7dc",
          backgroundImage:
            "radial-gradient(circle at 18% 12%, #faf6ee 0%, #ece7dc 58%, #e2dac9 100%)",
          color: "#2b2721",
          fontFamily: "Georgia, serif",
          border: "16px solid #f5f1e8",
        }}
      >
        {/* Top Brand Row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center" }}>
            <div
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "999px",
                backgroundColor: "#9d382c",
                color: "#faf2e3",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "28px",
                marginRight: "16px",
              }}
            >
              N
            </div>
            <div
              style={{
                fontSize: "34px",
                letterSpacing: "0.02em",
                color: "#2b2721",
              }}
            >
              Nivas
            </div>
          </div>

          <div
            style={{
              fontFamily: "sans-serif",
              fontSize: "15px",
              letterSpacing: "0.22em",
              textTransform: "uppercase",
              color: "#9a6a3e",
            }}
          >
            INDIA
          </div>
        </div>

        {/* Center Headline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            maxWidth: "900px",
          }}
        >
          <div
            style={{
              fontSize: "74px",
              lineHeight: 1.04,
              letterSpacing: "-0.02em",
              color: "#2b2721",
              marginBottom: "22px",
            }}
          >
            Verified homes & compatible flatmates.
          </div>
          <div
            style={{
              fontFamily: "sans-serif",
              fontSize: "25px",
              lineHeight: 1.45,
              color: "rgba(43, 39, 33, 0.72)",
            }}
          >
            Direct owners, lifestyle matching, and private end-to-end encrypted chat.
          </div>
        </div>

        {/* Bottom Clean Pills */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            paddingTop: "24px",
            borderTop: "1px solid rgba(43, 39, 33, 0.16)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontFamily: "sans-serif",
              fontSize: "17px",
              color: "#2b2721",
            }}
          >
            <div
              style={{
                padding: "10px 20px",
                borderRadius: "999px",
                backgroundColor: "#9d382c",
                color: "#faf2e3",
                marginRight: "14px",
              }}
            >
              Zero Brokerage
            </div>
            <div
              style={{
                padding: "10px 20px",
                borderRadius: "999px",
                border: "1px solid rgba(43, 39, 33, 0.24)",
                backgroundColor: "rgba(245, 241, 232, 0.9)",
                marginRight: "14px",
              }}
            >
              Verified Owners
            </div>
            <div
              style={{
                padding: "10px 20px",
                borderRadius: "999px",
                border: "1px solid rgba(43, 39, 33, 0.24)",
                backgroundColor: "rgba(245, 241, 232, 0.9)",
              }}
            >
              Private Chat
            </div>
          </div>

          <div
            style={{
              fontFamily: "sans-serif",
              fontSize: "18px",
              color: "rgba(43, 39, 33, 0.62)",
            }}
          >
            niwas-web.vercel.app
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}