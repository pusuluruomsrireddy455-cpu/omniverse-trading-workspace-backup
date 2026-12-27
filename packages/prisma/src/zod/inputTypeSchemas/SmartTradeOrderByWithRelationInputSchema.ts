import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { SortOrderInputSchema } from './SortOrderInputSchema';
import { OrderOrderByRelationAggregateInputSchema } from './OrderOrderByRelationAggregateInputSchema';
import { ExchangeAccountOrderByWithRelationInputSchema } from './ExchangeAccountOrderByWithRelationInputSchema';
import { BotOrderByWithRelationInputSchema } from './BotOrderByWithRelationInputSchema';
import { UserOrderByWithRelationInputSchema } from './UserOrderByWithRelationInputSchema';

export const SmartTradeOrderByWithRelationInputSchema: z.ZodType<Prisma.SmartTradeOrderByWithRelationInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  type: z.lazy(() => SortOrderSchema).optional(),
  entryType: z.lazy(() => SortOrderSchema).optional(),
  takeProfitType: z.lazy(() => SortOrderSchema).optional(),
  symbol: z.lazy(() => SortOrderSchema).optional(),
  ref: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  exchangeAccountId: z.lazy(() => SortOrderSchema).optional(),
  botId: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  ownerId: z.lazy(() => SortOrderSchema).optional(),
  createdAt: z.lazy(() => SortOrderSchema).optional(),
  updatedAt: z.lazy(() => SortOrderSchema).optional(),
  orders: z.lazy(() => OrderOrderByRelationAggregateInputSchema).optional(),
  exchangeAccount: z.lazy(() => ExchangeAccountOrderByWithRelationInputSchema).optional(),
  bot: z.lazy(() => BotOrderByWithRelationInputSchema).optional(),
  owner: z.lazy(() => UserOrderByWithRelationInputSchema).optional()
}).strict() as z.ZodType<Prisma.SmartTradeOrderByWithRelationInput>;

export default SmartTradeOrderByWithRelationInputSchema;
