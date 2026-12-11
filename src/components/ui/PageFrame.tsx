import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";

// The frame every screen sits in (#96): a maximum content width, centred, and one gap
// between the header and every section below it. See "Page patterns" in STYLE_GUIDE.md.
//
//   <PageFrame title="Customers" actions={<LinkButton href="/desk/customers/new">Add customer</LinkButton>}>
//     <Card>…</Card>
//   </PageFrame>
//
// width="wide" (the default) is for staff pages with tables and dashboards, up to 1280px.
// width="narrow" is for forms and a single record, 560px.
//
// When the title loads with the page's data (a climber's name), leave `title` out and
// render <PageHeader> as the frame's first child instead.
export default function PageFrame({
  title,
  back,
  beside,
  actions,
  width = "wide",
  children,
}: {
  title?: ReactNode;
  back?: ReactNode;
  beside?: ReactNode;
  actions?: ReactNode;
  width?: "wide" | "narrow";
  children?: ReactNode;
}) {
  return (
    <div className={`mx-auto flex w-full flex-col gap-4 ${width === "narrow" ? "max-w-narrow" : "max-w-page"}`}>
      {title !== undefined && <PageHeader title={title} back={back} beside={beside} actions={actions} />}
      {children}
    </div>
  );
}

// The page's one title (an <h1>), with an optional back link above it, something beside
// it (a day picker) and actions at the far end (the page's main button, a search).
export function PageHeader({
  title,
  back,
  beside,
  actions,
}: {
  title: ReactNode;
  back?: ReactNode;
  beside?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col items-start gap-1">
      {back}
      <div className="flex w-full flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <Typography variant="pageTitle">{title}</Typography>
          {beside}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
