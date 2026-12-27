import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeCreateNestedOneWithoutOrdersInputSchema } from './SmartTradeCreateNestedOneWithoutOrdersInputSchema';

export const OrderCreateWithoutExchangeAccountInputSchema: z.ZodType<Prisma.OrderCreateWithoutExchangeAccountInput> = z.object({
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
  createdAt: z.coerce.date().optional(),
  placedAt: z.coerce.date().optional().nullable(),
  syncedAt: z.coerce.date().optional().nullable(),
  filledAt: z.coerce.date().optional().nullable(),
  updatedAt: z.coerce.date().optional(),
  smartTrade: z.lazy(() => SmartTradeCreateNestedOneWithoutOrdersInputSchema)
}).strict() as z.ZodType<Prisma.OrderCreateWithoutExchangeAccountInput>;

export default OrderCreateWithoutExchangeAccountInputSchema;
