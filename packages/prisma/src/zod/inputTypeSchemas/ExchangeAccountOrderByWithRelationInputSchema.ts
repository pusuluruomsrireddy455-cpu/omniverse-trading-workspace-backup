import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { SortOrderInputSchema } from './SortOrderInputSchema';
import { UserOrderByWithRelationInputSchema } from './UserOrderByWithRelationInputSchema';
import { SmartTradeOrderByRelationAggregateInputSchema } from './SmartTradeOrderByRelationAggregateInputSchema';
import { OrderOrderByRelationAggregateInputSchema } from './OrderOrderByRelationAggregateInputSchema';
import { BotOrderByRelationAggregateInputSchema } from './BotOrderByRelationAggregateInputSchema';

export const ExchangeAccountOrderByWithRelationInputSchema: z.ZodType<Prisma.ExchangeAccountOrderByWithRelationInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  name: z.lazy(() => SortOrderSchema).optional(),
  label: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  exchangeCode: z.lazy(() => SortOrderSchema).optional(),
  apiKey: z.lazy(() => SortOrderSchema).optional(),
  secretKey: z.lazy(() => SortOrderSchema).optional(),
  password: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  isDemoAccount: z.lazy(() => SortOrderSchema).optional(),
  isPaperAccount: z.lazy(() => SortOrderSchema).optional(),
  ownerId: z.lazy(() => SortOrderSchema).optional(),
  createdAt: z.lazy(() => SortOrderSchema).optional(),
  updatedAt: z.lazy(() => SortOrderSchema).optional(),
  expired: z.lazy(() => SortOrderSchema).optional(),
  owner: z.lazy(() => UserOrderByWithRelationInputSchema).optional(),
  smartTrades: z.lazy(() => SmartTradeOrderByRelationAggregateInputSchema).optional(),
  orders: z.lazy(() => OrderOrderByRelationAggregateInputSchema).optional(),
  primaryBots: z.lazy(() => BotOrderByRelationAggregateInputSchema).optional(),
  bots: z.lazy(() => BotOrderByRelationAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountOrderByWithRelationInput>;

export default ExchangeAccountOrderByWithRelationInputSchema;
