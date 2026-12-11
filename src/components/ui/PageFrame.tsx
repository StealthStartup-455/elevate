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
type HeaderProps = {
  title: ReactNode;
  /** A back link above the title. */
  back?: ReactNode;
  /** One line of secondary text right under the title. */
  subtitle?: ReactNode;
  /** Next to the title, such as a day picker. */
  beside?: ReactNode;
  /** The page's buttons or search, at the far end of the header row. */
  actions?: ReactNode;
};

// The header props only render with a title, so the types refuse them without one
// rather than dropping them without a word.
type FrameHeader = HeaderProps | { [K in keyof HeaderProps]?: never };

export default function PageFrame({
  width = "wide",
  children,
  ...header
}: FrameHeader & {
  width?: "wide" | "narrow";
  children?: ReactNode;
}) {
  return (
    <div className={`mx-auto flex w-full flex-col gap-4 ${width === "narrow" ? "max-w-narrow" : "max-w-page"}`}>
      {header.title !== undefined && <PageHeader {...header} />}
      {children}
    </div>
  );
}

// The page's one title (an <h1>), with an optional back link above it, something beside
// it (a day picker) and actions at the far end (the page's main button, a search).
export function PageHeader({ title, back, subtitle, beside, actions }: HeaderProps) {
  return (
    <header className="flex flex-col items-start gap-1">
      {back}
      <div className="flex w-full flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <Typography variant="pageTitle">{title}</Typography>
            {beside}
          </div>
          {subtitle && <Typography variant="secondary">{subtitle}</Typography>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
