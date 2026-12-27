import { z } from 'zod';

/////////////////////////////////////////
// BOT LOG SCHEMA
/////////////////////////////////////////

export const BotLogSchema = z.object({
  id: z.number().int(),
  action: z.string(),
  triggerEventType: z.string().nullable(),
  context: z.string().nullable(),
  error: z.string().nullable(),
  startedAt: z.coerce.date(),
  endedAt: z.coerce.date(),
  createdAt: z.coerce.date(),
  botId: z.number().int(),
})

export type BotLog = z.infer<typeof BotLogSchema>

export default BotLogSchema;
