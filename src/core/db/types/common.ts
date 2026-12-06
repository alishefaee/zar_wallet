// src/db/types/common.ts

/**
 * Canonical decimal string for exact Big.js arithmetic (e.g., "0", "12.567", "-250.5").
 */
export type DecimalAmount = string;

/**
 * Unix epoch timestamp in milliseconds.
 */
export type UnixTimestamp = number;