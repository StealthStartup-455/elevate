import Typography from "@mui/material/Typography";
import type { Label, Tone } from "../day";

// Waiver and Message are plain text: the words say the state, and a warning
// or problem is also colored and semibold (STYLE_GUIDE.md, "Status").
const TONE: Record<Tone, object> = {
  ok: { color: "text.secondary" },
  normal: {},
  warning: { color: "warning.main", fontWeight: 600 },
  error: { color: "error.main", fontWeight: 600 },
};

// A Message text: plain, and colored and semibold when it is a warning or
// problem. A normal visit with nothing to say is a quiet ✓, with its words
// ("Nothing to note") for screen readers (#280).
export default function Tinted({ label }: { label: Label }) {
  if (label.tone === "ok") {
    return (
      <Typography variant="body" component="span" sx={TONE.ok}>
        <span aria-hidden="true">✓</span>
        <span className="sr-only">{label.text}</span>
      </Typography>
    );
  }
  return (
    <Typography variant="body" component="span" sx={TONE[label.tone]}>
      {label.text}
    </Typography>
  );
}
