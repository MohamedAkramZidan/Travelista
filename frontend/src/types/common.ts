export type UUID = string;

export type ISODateString = string;

export type ISODateTimeString = string;

export interface ApiError {
  code: string;
  message: string;
  field?: string;
}
