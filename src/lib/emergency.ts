export const demoAreas = {
  "demo-addis": "Addis Ababa (demo)",
  "demo-adama": "Adama (demo)",
  "demo-other": "Other area (demo)",
} as const;

export const emergencyStatuses = {
  pending: "Pending",
  submitted: "Submitted",
  delivered: "Delivered",
  acknowledged: "Acknowledged",
  "in-progress": "Assistance in progress",
  failed: "Failed",
} as const;

export type DemoArea = keyof typeof demoAreas;
export type EmergencyStatus = keyof typeof emergencyStatuses;

export type EmergencyReceipt = {
  id: string;
  status: EmergencyStatus;
  created_at: string;
  updated_at: string;
};

export type EmergencyQueueItem = EmergencyReceipt & { demo_area: DemoArea };

export function isEmergencyId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function isDemoArea(value: unknown): value is DemoArea {
  return typeof value === "string" && Object.hasOwn(demoAreas, value);
}

export function emergencyTime(value: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Addis_Ababa",
  }).format(new Date(value));
}

export function isEmergencyQueueItem(value: unknown): value is EmergencyQueueItem {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<EmergencyQueueItem>;
  return isEmergencyId(row.id) && isDemoArea(row.demo_area) &&
    typeof row.status === "string" && Object.hasOwn(emergencyStatuses, row.status) &&
    typeof row.created_at === "string" && Number.isFinite(Date.parse(row.created_at)) &&
    typeof row.updated_at === "string" && Number.isFinite(Date.parse(row.updated_at));
}
