"use client";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Typography from "@mui/material/Typography";
import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { useBackdropClose } from "@/components/ui/useBackdropClose";
import { useDeskDialogOpen } from "@/features/check-ins/desk-dialogs";
import { removeClimber } from "../actions";

// Deletes the climber for good, after an "are you sure" (#288). The action
// sends staff back to Customers.
export default function RemoveClimber({ climberId, climberName }: { climberId: string; climberName: string }) {
  const [open, setOpen] = useState(false);
  // Hold the scan popup while confirming (#92, #127).
  useDeskDialogOpen(open);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function close() {
    if (pending) return;
    setOpen(false);
    setError(null);
  }

  // Outside clicks close it too, but not the second click of a double-click (#134, #218).
  const onClose = useBackdropClose(open, close);

  function confirm() {
    setError(null);
    startTransition(async () => {
      try {
        setError((await removeClimber(climberId)).message);
      } catch (e) {
        // The redirect after a removal.
        unstable_rethrow(e);
        setError("Couldn't reach the server. Check the connection and try again.");
      }
    });
  }

  return (
    <>
      <Button variant="outlined" color="error" size="small" onClick={() => setOpen(true)}>
        Remove climber
      </Button>
      <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="remove-title">
        <DialogTitle id="remove-title">Are you sure?</DialogTitle>
        <DialogContent className="flex flex-col gap-3">
          <Typography variant="body">Remove {climberName}?</Typography>
          <Typography variant="secondary">
            This deletes their profile, waivers, passes, check-ins, class sign-ups and sales for good. Past sales
            totals will change. It can&apos;t be undone.
          </Typography>
          {error ? <Alert severity="error">{error}</Alert> : null}
        </DialogContent>
        <DialogActions>
          <Button disabled={pending} onClick={close}>
            Keep climber
          </Button>
          <Button variant="contained" color="error" disabled={pending} onClick={confirm}>
            {pending ? "Removing…" : "Remove climber"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
