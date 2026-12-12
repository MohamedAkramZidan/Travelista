import type { ISODateTimeString, UUID } from "./common";

/**
 * Schema-aligned User entity (matches migrations/init_schema.sql `users` table,
 * excluding server-only fields such as `password_hash` and `deleted_at`).
 */
export interface User {
  id: UUID;
  full_name: string;
  email: string;
  email_verified_at: ISODateTimeString | null;
  created_at: ISODateTimeString;
  updated_at: ISODateTimeString;
}
