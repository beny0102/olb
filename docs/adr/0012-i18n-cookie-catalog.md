# ADR 0012 — Cookie-selected locale with a flat catalog

- **Status:** Accepted
- **Date:** 2026-11-24
- **Deciders:** project maintainers
- **Related:** whitepaper §12 (experience layer), BL-07

## Context

Phase 1 shipped Spanish UI strings directly in components. The whitepaper calls
for internationalization, and the next product milestone needs a second locale
without duplicating routes or splitting the viewer, scorer and admin surfaces
into separate applications.

The app is a Next.js App Router project with server components, client
components and an offline scorer. A locale in the path would force every route,
link, service-worker cache entry and scorer deep link to carry a prefix, and the
offline bundle format is already versioned independently of routes.

## Decision

Use a cookie-selected locale:

- `olb_locale` holds `es` or `en`; Spanish is the default.
- No locale path prefix. Existing route names remain stable.
- One flat message catalog per namespace (`common`, `portal`, `scorer`,
  `admin`) with semantic keys and `{name}` interpolation.
- Server components read the cookie with `getI18n()`; client components receive
  the locale through `I18nProvider` and use `useI18n()`.
- `LocaleSwitcher` writes the cookie and refreshes the current route. It does
  not navigate to a different URL.
- Missing English keys fall back to Spanish; a missing key in both renders the
  key so tests and screens expose the gap.
- `Intl` formatting uses `LOCALE_TAG` (`es-MX`, `en-US`), not the short cookie
  value.

## Consequences

- Links, service-worker entries and scorer bookmarks stay locale-neutral.
- Search engines see one URL per page. Localized metadata follows the visitor's
  cookie, so crawlers receive the default locale. If SEO by language becomes a
  requirement, add explicit localized routes or `hreflang` later; that is a new
  decision, not a retrofit of every existing link.
- A user can switch language only in the UI, not by sharing a link with a
  locale. Acceptable for a league tool whose links are shared inside one
  community.
- The catalogs are plain TypeScript objects, so no runtime loader, no message
  extraction build step and no extra dependency. Translators must keep Spanish
  and English keys in sync; the i18n test enforces key parity and rejects empty
  values.
- Server rendering becomes request-dependent because the root layout reads a
  cookie. Pages that were static are rendered per request; the deployment
  already runs a Node server, and live game pages were dynamic anyway.
- The scorer's offline shell keeps the last rendered locale in the cookie; it
  does not download both catalogs separately. A locale change while offline
  needs one online refresh.

## Revisit triggers

- A requirement for shareable localized URLs, per-language SEO or
  `Accept-Language` negotiation.
- A third locale or translator tooling that needs extraction to files.
- Native apps or a public API that need the locale outside the web session.
