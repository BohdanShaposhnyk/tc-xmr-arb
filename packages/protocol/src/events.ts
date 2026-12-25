import { z } from "zod";
import { UnixMsSchema } from "./ids.js";

export const EventTypeSchema = z.enum([
  "start",
  "stop",
  "halt",
  "resume",
  "kill",
  "mismatch",
  "timeout_flatten",
  "flatten_skipped",
  "refund",
  "refund_pause",
  "stuck_swap",
  "mode_change",
  "config_change",
  "arm",
  "disarm",
  "topup_confirmed",
  "withdrawal_confirmed",
  "manual_swap",
]);
export type EventType = z.infer<typeof EventTypeSchema>;

export const EventSeveritySchema = z.enum(["info", "warn", "error"]);
export type EventSeverity = z.infer<typeof EventSeveritySchema>;

export const BotEventSchema = z.object({
  id: z.number().int().positive(),
  type: EventTypeSchema,
  severity: EventSeveritySchema,
  message: z.string(),
  payload: z.record(z.string(), z.unknown()),
  createdAtMs: UnixMsSchema,
});
export type BotEvent = z.infer<typeof BotEventSchema>;
