import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntFilterSchema } from './IntFilterSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { StringNullableFilterSchema } from './StringNullableFilterSchema';
import { BoolFilterSchema } from './BoolFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';
import { SmartTradeListRelationFilterSchema } from './SmartTradeListRelationFilterSchema';
import { ExchangeAccountScalarRelationFilterSchema } from './ExchangeAccountScalarRelationFilterSchema';
import { ExchangeAccountWhereInputSchema } from './ExchangeAccountWhereInputSchema';
import { ExchangeAccountListRelationFilterSchema } from './ExchangeAccountListRelationFilterSchema';
import { UserScalarRelationFilterSchema } from './UserScalarRelationFilterSchema';
import { UserWhereInputSchema } from './UserWhereInputSchema';
import { BotLogListRelationFilterSchema } from './BotLogListRelationFilterSchema';

export const BotWhereInputSchema: z.ZodType<Prisma.BotWhereInput> = z.object({
  AND: z.union([ z.lazy(() => BotWhereInputSchema),z.lazy(() => BotWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => BotWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => BotWhereInputSchema),z.lazy(() => BotWhereInputSchema).array() ]).optional(),
  id: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  type: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  name: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  label: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  symbol: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  enabled: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
  logging: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
  template: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  timeframe: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  processing: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
  createdAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  settings: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  state: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  exchangeAccountId: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  ownerId: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  smartTrades: z.lazy(() => SmartTradeListRelationFilterSchema).optional(),
  exchangeAccount: z.union([ z.lazy(() => ExchangeAccountScalarRelationFilterSchema),z.lazy(() => ExchangeAccountWhereInputSchema) ]).optional(),
  additionalExchangeAccounts: z.lazy(() => ExchangeAccountListRelationFilterSchema).optional(),
  owner: z.union([ z.lazy(() => UserScalarRelationFilterSchema),z.lazy(() => UserWhereInputSchema) ]).optional(),
  logs: z.lazy(() => BotLogListRelationFilterSchema).optional()
}).strict() as z.ZodType<Prisma.BotWhereInput>;

export default BotWhereInputSchema;
