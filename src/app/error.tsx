"use client";

import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import PageFrame from "@/components/ui/PageFrame";
import { errorPageHelp } from "@/lib/error-page";

// Shown instead of a page when something on it fails. The error code is the
// digest in the server log (instrumentation.ts), so staff can report it and we
// can find the exact error; errors in the browser have none, and the wording
// changes to match (errorPageHelp, #130). The message itself is never shown:
// in production it is generic for server errors anyway.
export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <main className="flex flex-1 flex-col justify-center p-4 sm:p-6">
      <PageFrame width="narrow" title="Something went wrong">
        <Typography variant="body">
          This page couldn&apos;t load. {errorPageHelp(error.digest)}
        </Typography>
        {error.digest ? (
          <Typography variant="secondary">Error code: {error.digest}</Typography>
        ) : null}
        <div>
          <Button variant="contained" onClick={() => retry()}>
            Try again
          </Button>
        </div>
      </PageFrame>
    </main>
  );
}
