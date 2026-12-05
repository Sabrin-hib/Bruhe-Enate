import type { Role } from "./roles";

export const dashboards: Record<Role, string> = {
  user: "/survivor",
  "action-taker": "/action-taker/dashboard",
  administrator: "/admin/dashboard",
};

export const loginPages: Record<Role, string> = {
  user: "/login",
  "action-taker": "/action-taker/login",
  administrator: "/admin/login",
};
