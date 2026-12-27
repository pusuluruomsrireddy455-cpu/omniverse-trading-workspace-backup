import { z } from 'zod';

/////////////////////////////////////////
// BOT SCHEMA
/////////////////////////////////////////

export const BotSchema = z.object({
  id: z.number().int(),
  type: z.string(),
  name: z.string(),
  label: z.string().nullable(),
  symbol: z.string(),
  enabled: z.boolean(),
  logging: z.boolean(),
  template: z.string(),
  timeframe: z.string().nullable(),
  processing: z.boolean(),
  createdAt: z.coerce.date(),
  settings: z.string(),
  state: z.string(),
  exchangeAccountId: z.number().int(),
  ownerId: z.number().int(),
})

export type Bot = z.infer<typeof BotSchema>

export default BotSchema;
