import { z } from 'zod';

/////////////////////////////////////////
// ORDER SCHEMA
/////////////////////////////////////////

export const OrderSchema = z.object({
  id: z.number().int(),
  status: z.string(),
  type: z.string(),
  entityType: z.string(),
  side: z.string(),
  price: z.number().nullable(),
  stopPrice: z.number().nullable(),
  relativePrice: z.number().nullable(),
  filledPrice: z.number().nullable(),
  fee: z.number().nullable(),
  symbol: z.string(),
  exchangeAccountId: z.number().int(),
  exchangeOrderId: z.string().nullable(),
  quantity: z.number(),
  smartTradeId: z.number().int(),
  createdAt: z.coerce.date(),
  placedAt: z.coerce.date().nullable(),
  syncedAt: z.coerce.date().nullable(),
  filledAt: z.coerce.date().nullable(),
  updatedAt: z.coerce.date(),
})

export type Order = z.infer<typeof OrderSchema>

export default OrderSchema;
