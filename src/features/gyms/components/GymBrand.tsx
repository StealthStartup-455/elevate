import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { controlHeight } from "@/components/ui/theme/tokens";

export default function GymBrand({ name, logoDataUrl }: { name: string; logoDataUrl: string | null }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      {logoDataUrl && (
        <Box
          component="img"
          src={logoDataUrl}
          alt={`${name} logo`}
          sx={{ width: controlHeight.lg, height: controlHeight.lg, objectFit: "contain", flexShrink: 0 }}
        />
      )}
      <Typography variant="cardTitle" component="span" sx={{ overflowWrap: "anywhere" }}>
        {name}
      </Typography>
    </div>
  );
}
