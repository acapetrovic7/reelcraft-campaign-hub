import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AdDesk — CRM za Meta Ads agenciju" },
      { name: "description", content: "Klijenti, kreative, kampanje, fakture i zadaci na jednom mestu." },
      { property: "og:title", content: "AdDesk — CRM za Meta Ads agenciju" },
      { property: "og:description", content: "Klijenti, kreative, kampanje, fakture i zadaci na jednom mestu." },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/pregled" });
  },
});
