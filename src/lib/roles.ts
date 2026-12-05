export const roles = {
  user: "User",
  administrator: "Administrator",
  "action-taker": "Action Taker",
} as const;

export type Role = keyof typeof roles;

export function parseRole(value: unknown): Role {
  return typeof value === "string" && Object.hasOwn(roles, value) ? value as Role : "user";
}
