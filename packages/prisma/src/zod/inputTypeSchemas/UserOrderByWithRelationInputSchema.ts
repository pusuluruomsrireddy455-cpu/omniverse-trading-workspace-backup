import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { SortOrderInputSchema } from './SortOrderInputSchema';
import { ExchangeAccountOrderByRelationAggregateInputSchema } from './ExchangeAccountOrderByRelationAggregateInputSchema';
import { SmartTradeOrderByRelationAggregateInputSchema } from './SmartTradeOrderByRelationAggregateInputSchema';
import { BotOrderByRelationAggregateInputSchema } from './BotOrderByRelationAggregateInputSchema';

export const UserOrderByWithRelationInputSchema: z.ZodType<Prisma.UserOrderByWithRelationInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  email: z.lazy(() => SortOrderSchema).optional(),
  displayName: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  role: z.lazy(() => SortOrderSchema).optional(),
  exchangeAccounts: z.lazy(() => ExchangeAccountOrderByRelationAggregateInputSchema).optional(),
  smartTrades: z.lazy(() => SmartTradeOrderByRelationAggregateInputSchema).optional(),
  bots: z.lazy(() => BotOrderByRelationAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserOrderByWithRelationInput>;

export default UserOrderByWithRelationInputSchema;
