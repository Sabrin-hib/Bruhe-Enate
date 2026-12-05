export const privateLockCookie = "tilla-private-lock";
export const privateLockSeconds = 8 * 60 * 60;
export const privateExitSignal = "tilla-private-exit";

export function hasPrivateSurface(path: string) {
  return /^\/(survivor|workspace|admin\/dashboard|action-taker\/(dashboard|access)|auth\/(setup|mfa|enroll)|help|calendar)(\/|$)/.test(path);
}
