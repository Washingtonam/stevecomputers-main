# React + Vite

## Storefront support features

- Superadmins can edit the store WhatsApp number from **Store Settings**. Storefront contact and order-support links read the public settings endpoint.
- The floating sales assistant collects product, quantity, needs, delivery area, and contact details, then prepares a WhatsApp handoff. Online hot agents are offered first.
- Customer registration and **My Profile** support phone and delivery address details.

Run `npm test`, `npm run lint`, and `npm run build` in this directory to test and validate the frontend.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
