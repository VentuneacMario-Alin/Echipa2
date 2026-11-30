export type UserRole = "admin" | "editor" | "cititor";

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
}

export type ResourceStatus = "disponibil" | "in_utilizare" | "mentenanta" | "retras";
export type AttachmentKind = "link" | "fisier";
export type BookingStatus = "pending" | "confirmed" | "cancelled" | "completed" | "active";

export interface ResourceType {
  id: number;
  name: string;
  description: string | null;
}

export interface Category {
  id: number;
  name: string;
  description: string | null;
  parent_id: number | null;
  created_at: string;
}

export interface Attachment {
  id?: number;
  resource_id?: number;
  kind: AttachmentKind;
  title?: string | null;
  url?: string | null;
  storage_path?: string | null;
  file_name?: string | null;
  mime_type?: string | null;
  size_bytes?: number | null;
  uploaded_by?: number | null;
  created_at?: string;
}

export interface Resource {
  id: number;
  name: string;
  description: string | null;
  type_id: number;
  type_name: string;
  category_id: number | null;
  category_name: string | null;
  status: ResourceStatus;
  location: string | null;
  identifier: string | null;
  acquired_on: string | null;
  owner_id: number | null;
  created_by: number | null;
  updated_by: number | null;
  created_at: string;
  updated_at: string;
  tags: string[];
  attributes: Record<string, string>;
  attachments: Attachment[];
}

export interface ResourcePayload {
  name: string;
  description: string | null;
  type_id: number;
  category_id: number | null;
  status: ResourceStatus;
  location: string | null;
  identifier: string | null;
  acquired_on: string | null;
  tags: string[];
  attributes?: Record<string, string>;
  attachments?: Attachment[];
}

export interface Booking {
  id: number;
  resource_id: number;
  user_id: number;
  start_at: string;
  end_at: string;
  status: BookingStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface BookingPayload {
  start_at: string;
  end_at: string;
  notes: string | null;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
}
