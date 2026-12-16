"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import type { PopperProps } from "@mui/material/Popper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { type ReactNode, useActionState } from "react";
import { type LoginState, login } from "../actions";
import type { TestLoginGroup } from "../demo-logins";

// What to try as each kind of user, for whoever is testing. The steps follow
// the desk POS (/desk/pos) and the climber's Membership tab (/me/membership).
const TEST_GUIDE: { title: string; login: string; steps: string[] }[] = [
  {
    title: "Front desk",
    login: "desk",
    steps: [
      "Check-in: find a climber and check them in.",
      "POS tab: pick a climber, add a pass or membership, press Checkout, then Tender (card or cash).",
      "Under Today's sales, Void a sale to undo it.",
    ],
  },
  {
    title: "Climber who just joined (no waiver, no membership)",
    login: "demo-missing-none",
    steps: [
      "Open the Membership tab, open Membership under your plan, pick one and press Pay. It's a demo: nothing is charged.",
      "Your plan turns Active, and the Membership section goes away. The waiver can still be signed from Home.",
      "Rentals and chalk can be bought too. Purchase history lists everything bought.",
      "Log in as desk: the purchase is in the POS under Today's sales, as Online.",
    ],
  },
  {
    title: "Climber with an active membership",
    login: "demo-valid-active",
    steps: [
      "Open the Purchase tab: there is no Membership section, with a warning saying why. Rentals and chalk can still be bought.",
    ],
  },
];

function TestingGuide() {
  return (
    <Box sx={{ p: 1, pb: 3 }}>
      <Typography variant="subtitle2" sx={{ mb: 1 }}>
        Testing guide
      </Typography>
      {TEST_GUIDE.map((g) => (
        <Box key={g.login} sx={{ mb: 2 }}>
          <Typography variant="caption" component="p" sx={{ fontWeight: 700 }}>
            {g.title}
          </Typography>
          <Typography variant="caption" component="p">
            Log in as <code>{g.login}</code>, password <code>{g.login}</code>
          </Typography>
          <Box component="ol" sx={{ m: 0, pl: 5, fontSize: "0.75rem", listStyle: "decimal" }}>
            {g.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

function TestLoginsHint({ groups }: { groups: TestLoginGroup[] }) {
  return (
    <Box sx={{ p: 1 }}>
      <Typography variant="subtitle2" sx={{ mb: 1 }}>
        Test logins
      </Typography>
      <Typography variant="caption" component="p" sx={{ mb: 2 }}>
        Type the username (or a climber&apos;s email) in the Email box. For the demo logins the password is the same
        as what you typed.
      </Typography>
      {groups.map((group) => (
        <Box key={group.title} sx={{ mb: 3 }}>
          <Typography variant="caption" component="p" sx={{ fontWeight: 700, mb: 1 }}>
            {group.title}
          </Typography>
          <Box component="table" sx={{ borderCollapse: "collapse", fontSize: "0.75rem" }}>
            <thead>
              <tr>
                <Box component="th" sx={{ textAlign: "left", pr: 3, pb: 0.5 }}>
                  Username
                </Box>
                <Box component="th" sx={{ textAlign: "left", pr: 3, pb: 0.5 }}>
                  Password
                </Box>
                <Box component="th" sx={{ textAlign: "left", pb: 0.5 }}>
                  What it is
                </Box>
              </tr>
            </thead>
            <tbody>
              {group.logins.map((l) => (
                <tr key={l.username}>
                  <Box
                    component="td"
                    sx={{
                      pr: 3,
                      py: 0.5,
                      fontFamily: "var(--font-geist-mono)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {l.username}
                  </Box>
                  <Box
                    component="td"
                    sx={{
                      pr: 3,
                      py: 0.5,
                      fontFamily: "var(--font-geist-mono)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {l.password}
                  </Box>
                  <Box component="td" sx={{ py: 0.5 }}>
                    {l.note}
                  </Box>
                </tr>
              ))}
            </tbody>
          </Box>
        </Box>
      ))}
      <Typography variant="caption" component="p">
        Any climber in the mock data also works as <code>first.last</code>. The real logins use the{" "}
        <code>SEED_LOGIN_PASSWORD</code> from the .env the seed ran with (see the README).
      </Typography>
    </Box>
  );
}

// The tooltip is long. Positioned `absolute` it ran past the bottom of the
// window, gave the page a second scrollbar and shifted the layout sideways.
// `fixed` keeps it out of the page's scroll height, and fitToViewport caps its
// height to the room left beside the (i), so only the tooltip itself scrolls.
const VIEWPORT_GAP = 16;
const TEST_LOGINS_POPPER_OPTIONS: NonNullable<PopperProps["popperOptions"]> = {
  strategy: "fixed",
  modifiers: [
    {
      name: "fitToViewport",
      enabled: true,
      phase: "beforeWrite",
      fn: ({
        state,
      }: {
        state: { placement: string; elements: { reference: Element; popper: HTMLElement } };
      }) => {
        const anchor = state.elements.reference.getBoundingClientRect();
        const room = state.placement.startsWith("top")
          ? anchor.top
          : window.innerHeight - anchor.bottom;
        const maxHeight = Math.max(room - 2 * VIEWPORT_GAP, 120);
        state.elements.popper.style.setProperty("--test-logins-max-height", `${maxHeight}px`);
      },
    },
  ],
};

/**
 * The (i) next to "Log in": a testing guide and every test login by kind of
 * user. Only in demo mode, decided at request time by the login page (#137).
 */
export function TestLoginsInfo({ testLogins }: { testLogins: TestLoginGroup[] }) {
  if (testLogins.length === 0) return null;
  return (
    <Tooltip
      title={
        <>
          <TestingGuide />
          <TestLoginsHint groups={testLogins} />
        </>
      }
      placement="bottom-start"
      enterTouchDelay={0}
      leaveTouchDelay={15000}
      // Long, so it scrolls; the tooltip stays open while the pointer is on it.
      slotProps={{
        popper: { popperOptions: TEST_LOGINS_POPPER_OPTIONS },
        tooltip: {
          sx: {
            maxWidth: "min(440px, calc(100vw - 32px))",
            maxHeight: "var(--test-logins-max-height, 80vh)",
            overflowY: "auto",
          },
        },
      }}
    >
      <Box
        component="button"
        type="button"
        aria-label="Show demo accounts"
        sx={{
          width: 22,
          height: 22,
          borderRadius: "50%",
          border: "1.5px solid",
          borderColor: "text.secondary",
          color: "text.secondary",
          background: "none",
          font: "italic 700 0.8rem Georgia, serif",
          lineHeight: 1,
          cursor: "help",
          p: 0,
          "&:hover, &:focus-visible": {
            borderColor: "primary.main",
            color: "primary.main",
          },
        }}
      >
        i
      </Box>
    </Tooltip>
  );
}

// Log in fields with "Join the gym" right under them. The label always says
// Email because this page is built ahead of time, but in demo mode a demo
// username works there too (see actions.ts). The "i" next to the title lists
// a testing guide and the test logins (TestLoginsInfo, passed in as `info`).
type Props = {
  info?: ReactNode;
  title?: string;
  subtitle?: string;
  signupHref?: string;
  signupLabel?: string;
  alternateHref?: string;
  alternateLabel?: string;
};

export default function LoginForm({
  info,
  title = "Log in",
  subtitle = "Welcome back to Elevate.",
  signupHref = "/signup",
  signupLabel = "Sign up",
  alternateHref = "/gym/signup",
  alternateLabel = "I manage a gym",
}: Props) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(login, {});

  return (
    <Card variant="outlined" sx={{ width: "100%", maxWidth: 420, borderRadius: 3 }}>
      <CardContent>
        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <Typography variant="h5" component="h1" sx={{ fontWeight: 700 }}>
            {title}
          </Typography>
          {info}
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1, mb: 5 }}>
          {subtitle}
        </Typography>

        <Box component="form" action={formAction} noValidate>
          <Stack spacing={4}>
            <TextField
              name="email"
              label="Email"
              type="email"
              required
              fullWidth
              autoComplete="username"
              slotProps={{
                htmlInput: { autoCapitalize: "none", spellCheck: false },
                // Always above the box: on iOS, autofill and the keyboard can
                // fill the field without MUI noticing, and the label then sat
                // on top of what was typed.
                inputLabel: { shrink: true },
              }}
            />
            <TextField
              name="password"
              label="Password"
              type="password"
              required
              fullWidth
              autoComplete="current-password"
              slotProps={{ inputLabel: { shrink: true } }}
            />
            {state.error ? <Alert severity="error">{state.error}</Alert> : null}
            <Button type="submit" variant="contained" size="large" disabled={pending}>
              {pending ? "Logging in…" : "Log in"}
            </Button>
            <Button component={Link} href={signupHref} variant="outlined" size="large">
              {signupLabel}
            </Button>
            <Button component={Link} href={alternateHref} variant="outlined" size="large">
              {alternateLabel}
            </Button>
          </Stack>
        </Box>
      </CardContent>
    </Card>
  );
}
