"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { useRef, useState } from "react";
import { scanBarcode } from "../actions";
import { useOtherDeskDialogOpen } from "../desk-dialogs";
import { reportScanError } from "../scan-errors";
import BarcodeCamera from "./BarcodeCamera";

// The desk's camera, always on (#272). A climber holds their barcode up and it
// is scanned without anyone opening Check in: the scan goes to the desk like
// "Simulate scan" does, and the arrival toast shows up. Bad barcodes show a
// red toast. It sits in the corner of every desk page, and stops while a desk
// dialog is open (Check in has its own camera) or when staff pause it.

// The same barcode isn't handled again this soon, so one held up for a while
// (or a bad one) makes one toast, not a stream of them.
const SAME_BARCODE_MS = 8000;

export default function DeskCamera() {
  const [paused, setPaused] = useState(false);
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
    <Paper
      elevation={4}
      role="region"
      aria-label="Barcode scanner"
      className="fixed bottom-4 left-4 flex w-48 flex-col gap-2 p-2"
      sx={{ zIndex: (theme) => theme.zIndex.snackbar }}
    >
      <div className="flex items-center justify-between gap-2">
        <Typography variant="secondary">{running ? "Scanner on" : paused ? "Scanner paused" : "Scanner waiting"}</Typography>
        <Button size="small" variant="outlined" onClick={() => setPaused((p) => !p)}>
          {paused ? "Resume" : "Pause"}
        </Button>
      </div>
      {running ? (
        <BarcodeCamera
          onRead={read}
          renderError={() => <Typography variant="secondary">Camera off. Allow camera access to scan.</Typography>}
        />
      ) : (
        <Box className="aspect-4/3 w-full" sx={{ bgcolor: "action.hover", borderRadius: 2 }} />
      )}
    </Paper>
  );
}
