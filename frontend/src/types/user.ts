import type { ISODateTimeString, UUID } from "./common";

/**
 * Schema-aligned User entity (matches docs/database/schema.md User table,
 * excluding sensitive server-only fields such as password_hash).
 */
export interface User {
  user_id: UUID;
  full_name: string;
  email: string;
  created_at: ISODateTimeString;
}
