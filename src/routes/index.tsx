import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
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
