import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import LinkArrow from "@/components/ui/LinkArrow";

// Points a climber with no gym yet at Explore: nobody signed in, or signed in
// but still a demo sign-up that hasn't chosen a gym (#301). Reused by Home,
// Membership and Check in.
export default function ExploreInvite({ message }: { message: string }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-start gap-2">
        <Typography variant="body">{message}</Typography>
        <LinkArrow href="/me/explore">Explore gyms</LinkArrow>
      </CardContent>
    </Card>
  );
}
