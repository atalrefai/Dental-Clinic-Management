const FAVICON_SELECTOR = 'link[rel="icon"]';

export function setBrandingFavicon(href: string, mime?: string | null) {
  if (typeof document === "undefined") return;

  let link = document.querySelector<HTMLLinkElement>(FAVICON_SELECTOR);
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.appendChild(link);
  }

  if (mime) link.type = mime;
  else link.removeAttribute("type");

  link.href = href;
}
