const publicRoutes = [
  /^\/$/,
  /^\/products$/,
  /^\/product\/[^/]+$/,
  /^\/about$/,
  /^\/contact$/,
  /^\/services\/(pos|cctv|repairs|training)$/
];

export const isPrivateOrUnknownRoute = (pathname) => {
  const privateRoute =
    /^\/admin(?:\/|$)/.test(pathname) ||
    /^\/agent(?:\/|$)/.test(pathname) ||
    /^\/(login|register|cart|checkout|success|profile)(?:\/|$)/.test(pathname) ||
    /^\/orders(?:\/|$)/.test(pathname);

  return privateRoute || !publicRoutes.some((route) => route.test(pathname));
};
