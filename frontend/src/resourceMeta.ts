import type { Resource, ResourceStatus } from "./types";

export const STATUS_LABELS: Record<ResourceStatus, string> = {
  disponibil: "Disponibil",
  in_utilizare: "În utilizare",
  mentenanta: "În mentenanță",
  retras: "Retras",
};

export function formatStatus(status: ResourceStatus): string {
  return STATUS_LABELS[status] || status;
}

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i;

export function getResourceImageUrl(resource: Pick<Resource, "attachments"> | null | undefined): string | null {
  if (!resource?.attachments?.length) return null;
  for (const item of resource.attachments) {
    if (item.kind === "link" && item.url && /^https?:\/\//i.test(item.url)) {
      if (item.title === "__image__" || IMAGE_EXT_RE.test(item.url)) {
        return item.url;
      }
    }
  }
  return null;
}

export function formatDateRo(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("ro-RO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
