import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/favicon.ico")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { getBrandingFavicon } = await import("@/lib/branding-favicon.server");
        const { body, mime, etag } = await getBrandingFavicon();

        if (request.headers.get("if-none-match") === etag) {
          return new Response(null, { status: 304 });
        }

        return new Response(body, {
          status: 200,
          headers: {
            "Content-Type": mime,
            "Cache-Control": "public, max-age=3600, must-revalidate",
            ETag: etag,
          },
        });
      },
    },
  },
});
