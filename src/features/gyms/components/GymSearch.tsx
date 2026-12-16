"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { unstable_rethrow } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import DisabledReason from "@/components/ui/DisabledReason";
import StatusPill from "@/components/ui/StatusPill";
import { useBackdropClose } from "@/components/ui/useBackdropClose";
import { joinGym, openJoinedGym, searchGyms } from "../actions";
import type { GymSearchResult } from "../queries";

export default function GymSearch({ initialGyms }: { initialGyms: GymSearchResult[] }) {
  const [gyms, setGyms] = useState(initialGyms);
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<GymSearchResult | null>(null);
  const latestSearch = useRef(0);

  function updateSearch(value: string) {
    const request = ++latestSearch.current;
    startTransition(async () => {
      const results = await searchGyms(value);
      if (request === latestSearch.current) setGyms(results);
    });
  }

  return (
    <Box>
      <TextField
        label="Search gyms"
        type="search"
        fullWidth
        onChange={(event) => updateSearch(event.target.value)}
        slotProps={{ htmlInput: { autoComplete: "off" } }}
      />
      {pending ? (
        <Box sx={{ display: "flex", justifyContent: "center", p: 3 }}>
          <CircularProgress size={24} aria-label="Searching gyms" />
        </Box>
      ) : (
        <List disablePadding sx={{ mt: 2 }}>
          {gyms.map((gym) => (
            <ListItem key={gym.id} disableGutters divider className="justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <Typography variant="body" sx={{ overflowWrap: "anywhere" }}>{gym.name}</Typography>
                {gym.joinedClimberId && <StatusPill status="ok" label="Joined" />}
              </div>
              {gym.joinedClimberId ? (
                <form action={openJoinedGym.bind(null, gym.joinedClimberId)}>
                  <Button type="submit" variant="outlined" color="secondary" aria-label={`Open ${gym.name}`}>
                    Open
                  </Button>
                </form>
              ) : (
                <Button variant="outlined" aria-label={`Join ${gym.name}`} onClick={() => setSelected(gym)}>
                  Join
                </Button>
              )}
            </ListItem>
          ))}
        </List>
      )}
      {!pending && gyms.length === 0 && (
        <Typography variant="secondary" sx={{ p: 2 }}>
          No gyms match that search.
        </Typography>
      )}
      {selected && <ConfirmJoin gym={selected} close={() => setSelected(null)} />}
    </Box>
  );
}

function ConfirmJoin({ gym, close }: { gym: GymSearchResult; close: () => void }) {
  const titleId = useId();
  const [error, setError] = useState(false);
  // The gym may already have a record for this person (#234): say so once,
  // then "Join anyway" goes ahead. Nothing about who it is is shown.
  const [possibleDuplicate, setPossibleDuplicate] = useState(false);
  const [joining, startJoining] = useTransition();
  const onClose = useBackdropClose(true, () => {
    if (!joining) close();
  });

  function confirm() {
    setError(false);
    startJoining(async () => {
      try {
        const data = new FormData();
        if (possibleDuplicate) data.set("confirmDuplicate", "yes");
        const result = await joinGym(gym.slug, data);
        if (result?.status === "possible-duplicate") setPossibleDuplicate(true);
      } catch (error) {
        unstable_rethrow(error);
        setError(true);
      }
    });
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby={titleId}>
      <DialogTitle id={titleId}>Join {gym.name}?</DialogTitle>
      <DialogContent>
        <Typography variant="body">Your climber profile will be added to this gym.</Typography>
        {possibleDuplicate && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            You may already be registered here; ask the front desk. If you join anyway, the gym may end up with
            two records for you.
          </Alert>
        )}
        {error && <Alert severity="error">Couldn&apos;t join the gym. Check your connection and try again.</Alert>}
      </DialogContent>
      <DialogActions>
        {joining ? (
          <DisabledReason reason="Joining the gym">
            <Button disabled>Cancel</Button>
          </DisabledReason>
        ) : <Button autoFocus onClick={close}>Cancel</Button>}
        <Button variant="contained" loading={joining} onClick={confirm}>
          {possibleDuplicate ? "Join anyway" : "Join gym"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
