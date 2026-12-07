import { randomBytes } from "node:crypto";

// A public lookup identifier is a bearer secret. Six digits are trivially enumerable.
export const ORDER_NUMBER_PATTERN = /^ORD-[0-9A-F]{24}$/;
export function generateOrderNumber() { return `ORD-${randomBytes(12).toString("hex").toUpperCase()}`; }
