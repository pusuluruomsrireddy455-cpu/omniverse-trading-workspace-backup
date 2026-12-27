import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const OrderUncheckedCreateWithoutExchangeAccountInputSchema: z.ZodType<Prisma.OrderUncheckedCreateWithoutExchangeAccountInput> = z.object({
  id: z.number().int().optional(),
  status: z.string().optional(),
  type: z.string(),
  entityType: z.string(),
  side: z.string(),
  price: z.number().optional().nullable(),
  stopPrice: z.number().optional().nullable(),
  relativePrice: z.number().optional().nullable(),
  filledPrice: z.number().optional().nullable(),
  fee: z.number().optional().nullable(),
  symbol: z.string(),
  exchangeOrderId: z.string().optional().nullable(),
  quantity: z.number(),
  smartTradeId: z.number().int(),
  createdAt: z.coerce.date().optional(),
  placedAt: z.coerce.date().optional().nullable(),
  syncedAt: z.coerce.date().optional().nullable(),
  filledAt: z.coerce.date().optional().nullable(),
  updatedAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.OrderUncheckedCreateWithoutExchangeAccountInput>;

export default OrderUncheckedCreateWithoutExchangeAccountInputSchema;
