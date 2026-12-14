# React + Vite

## Storefront support features

- Superadmins can edit the store WhatsApp number from **Store Settings**. Storefront contact and order-support links read the public settings endpoint.
- The floating sales assistant collects product, quantity, needs, delivery area, and contact details, then prepares a WhatsApp handoff. Online hot agents are offered first.
- Customer registration and **My Profile** support phone and delivery address details.

## Storefront SEO and deployment

- Production builds use `VITE_SITE_URL=https://stevecomputers-frontend.vercel.app` from the tracked `.env.production` file for page canonical URLs and LocalBusiness structured data. Set or update the Vercel project `VITE_SITE_URL` environment variable to override this default if the primary domain changes; configure it in the runtime environment as well so the sitemap and robots endpoints use that domain. Outside production, when unset, page canonical tags and the sitemap/robots endpoints use the current deployment origin.
- Vercel serves `/robots.txt` and `/sitemap.xml` from serverless functions. The sitemap contains known public pages and adds product detail URLs only for products returned by the public products API.
- Admin, agent, account, and transaction routes are marked `noindex,nofollow` in page metadata and Vercel response headers where supported. They are also excluded from the sitemap and disallowed in robots.txt.
- LocalBusiness structured data uses the existing public WhatsApp setting for its telephone when configured. Street address and opening hours remain unset until verified business information is provided.
- Optional `VITE_BUSINESS_STREET_ADDRESS` adds a verified street address to a `PostalAddress` with Benin City and Nigeria. Optional `VITE_BUSINESS_OPENING_HOURS` accepts semicolon-separated Schema.org values such as `Mo-Fr 09:00-17:00; Sa 10:00-14:00`. Leave either variable blank until verified; blank values are omitted from JSON-LD.

Run `npm test`, `npm run lint`, and `npm run build` in this directory to test and validate the frontend.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
