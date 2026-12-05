export const portalRoutes = {
  user: "/calendar",
  administrator: "/admin/login",
  "action-taker": "/action-taker/login",
  donation: "/donation",
} as const;

export function portalDestination(value: unknown) {
  return typeof value === "string" && Object.hasOwn(portalRoutes, value)
    ? portalRoutes[value as keyof typeof portalRoutes]
    : null;
}
