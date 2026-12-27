import { z } from 'zod';

/////////////////////////////////////////
// PAPER ORDER SCHEMA
/////////////////////////////////////////

export const PaperOrderSchema = z.object({
  id: z.number().int(),
  type: z.string(),
  symbol: z.string(),
  side: z.string(),
  quantity: z.number(),
  price: z.number().nullable(),
  filledPrice: z.number().nullable(),
  lastTradeTimestamp: z.coerce.date(),
  status: z.string(),
  fee: z.number(),
  createdAt: z.coerce.date(),
})

export type PaperOrder = z.infer<typeof PaperOrderSchema>

export default PaperOrderSchema;
