import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { SortOrderInputSchema } from './SortOrderInputSchema';
import { SmartTradeOrderByRelationAggregateInputSchema } from './SmartTradeOrderByRelationAggregateInputSchema';
import { ExchangeAccountOrderByWithRelationInputSchema } from './ExchangeAccountOrderByWithRelationInputSchema';
import { ExchangeAccountOrderByRelationAggregateInputSchema } from './ExchangeAccountOrderByRelationAggregateInputSchema';
import { UserOrderByWithRelationInputSchema } from './UserOrderByWithRelationInputSchema';
import { BotLogOrderByRelationAggregateInputSchema } from './BotLogOrderByRelationAggregateInputSchema';

export const BotOrderByWithRelationInputSchema: z.ZodType<Prisma.BotOrderByWithRelationInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  type: z.lazy(() => SortOrderSchema).optional(),
  name: z.lazy(() => SortOrderSchema).optional(),
  label: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  symbol: z.lazy(() => SortOrderSchema).optional(),
  enabled: z.lazy(() => SortOrderSchema).optional(),
  logging: z.lazy(() => SortOrderSchema).optional(),
  template: z.lazy(() => SortOrderSchema).optional(),
  timeframe: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  processing: z.lazy(() => SortOrderSchema).optional(),
  createdAt: z.lazy(() => SortOrderSchema).optional(),
  settings: z.lazy(() => SortOrderSchema).optional(),
  state: z.lazy(() => SortOrderSchema).optional(),
  exchangeAccountId: z.lazy(() => SortOrderSchema).optional(),
  ownerId: z.lazy(() => SortOrderSchema).optional(),
  smartTrades: z.lazy(() => SmartTradeOrderByRelationAggregateInputSchema).optional(),
  exchangeAccount: z.lazy(() => ExchangeAccountOrderByWithRelationInputSchema).optional(),
  additionalExchangeAccounts: z.lazy(() => ExchangeAccountOrderByRelationAggregateInputSchema).optional(),
  owner: z.lazy(() => UserOrderByWithRelationInputSchema).optional(),
  logs: z.lazy(() => BotLogOrderByRelationAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.BotOrderByWithRelationInput>;

export default BotOrderByWithRelationInputSchema;
