"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useRef, useState } from "react";
import { scanBarcode } from "../actions";
import { useOtherDeskDialogOpen } from "../desk-dialogs";
import { reportScanError } from "../scan-errors";
import HelpTip from "@/components/ui/HelpTip";
import BarcodeCamera from "./BarcodeCamera";

// The desk's camera, always on (#272). A climber holds their barcode up and it
// is scanned without anyone opening Check in: the scan goes to the desk like
// "Simulate scan" does, and the arrival toast shows up. Bad barcodes show a
// red toast. It sits in the nav bar of every desk page, so it never covers the
// page (#293), and stops while a desk dialog is open (Check in has its own
// camera) or when staff pause it.

// The same barcode isn't handled again this soon, so one held up for a while
// (or a bad one) makes one toast, not a stream of them.
const SAME_BARCODE_MS = 8000;

export default function DeskCamera() {
  const [paused, setPaused] = useState(false);
  // No camera, or no permission: the scanner says it's off, not on (#293 review).
  const [cameraOff, setCameraOff] = useState(false);
  const dialogOpen = useOtherDeskDialogOpen();
  const handled = useRef(new Map<string, number>());

  async function read(text: string) {
    const now = Date.now();
    const last = handled.current.get(text);
    if (last !== undefined && now - last < SAME_BARCODE_MS) return;
    handled.current.set(text, now);
    try {
      const result = await scanBarcode(text);
      if (result.ok) return;
      reportScanError(
        result.reason === "not_barcode" ? "Not a student ID barcode." : `No climber has ${result.studentId}.`,
        text,
      );
    } catch {
      reportScanError("Couldn't reach the server to scan.", "");
    }
  }

  const running = !paused && !dialogOpen;
  return (
    // Always as tall as the preview, so pausing (a desk dialog or dropdown
    // opening) or "Scanner off" never changes the nav's height and shifts the
    // page under the pointer.
    <Box role="region" aria-label="Barcode scanner" className="flex min-h-12 flex-wrap items-center gap-2">
      {running ? (
        <BarcodeCamera
          compact
          onRead={read}
          onError={() => setCameraOff(true)}
          renderError={() => null}
        />
      ) : (
        <Box className="aspect-4/3 w-16" sx={{ bgcolor: "action.hover", borderRadius: 2 }} />
      )}
      {running && cameraOff ? (
        <span className="flex items-center gap-1">
          <Typography variant="secondary">Scanner off</Typography>
          <HelpTip label="Why the scanner is off" title="No camera, or camera access isn't allowed for this site." />
        </span>
      ) : (
        <Typography variant="secondary">{running ? "Scanner on" : paused ? "Scanner paused" : "Scanner waiting"}</Typography>
      )}
      <Button
        size="small"
        variant="outlined"
        onClick={() => {
          // Resuming tries the camera again.
          setCameraOff(false);
          setPaused((p) => !p);
        }}
      >
        {paused ? "Resume" : "Pause"}
      </Button>
    </Box>
  );
}
