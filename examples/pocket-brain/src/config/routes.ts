/**
 * Centralized route configuration
 * Single source of truth for all application routes
 */

export const RoutePath = {
  HOME: "/",
  CHAT: "/app",
  LEGACY_CHAT: "/chat",
} as const;

export type RoutePathType = (typeof RoutePath)[keyof typeof RoutePath];
