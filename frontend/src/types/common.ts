export type UUID = string;

export type ISODateString = string;

export type ISODateTimeString = string;

export type CurrencyCode = "USD" | "EUR" | "EGP" | "AED" | "GBP";

export const CABIN_CLASSES = [
  "Economy",
  "Premium Economy",
  "Business",
  "First",
] as const;
export type CabinClass = (typeof CABIN_CLASSES)[number];

export const TRAVELER_TYPES = ["adult", "child", "infant"] as const;
export type TravelerType = (typeof TRAVELER_TYPES)[number];

export interface ApiError {
  code: string;
  message: string;
  field?: string;
}
