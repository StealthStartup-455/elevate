import Typography from "@mui/material/Typography";
import type { Label, Tone } from "../day";

// Waiver and Message are plain text: the words say the state, and a warning
// or problem is also colored and semibold (STYLE_GUIDE.md, "Status").
const TONE: Record<Tone, object> = {
  normal: {},
  warning: { color: "warning.main", fontWeight: 600 },
  error: { color: "error.main", fontWeight: 600 },
};

// A Message text: plain, and colored and semibold when it is a warning or problem.
export default function Tinted({ label }: { label: Label }) {
  return (
    <Typography variant="body" component="span" sx={TONE[label.tone]}>
      {label.text}
    </Typography>
  );
}
