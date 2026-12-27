import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotWhereInputSchema } from './BotWhereInputSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { BoolFilterSchema } from './BoolFilterSchema';
import { StringNullableFilterSchema } from './StringNullableFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';
import { IntFilterSchema } from './IntFilterSchema';
import { SmartTradeListRelationFilterSchema } from './SmartTradeListRelationFilterSchema';
import { ExchangeAccountScalarRelationFilterSchema } from './ExchangeAccountScalarRelationFilterSchema';
import { ExchangeAccountWhereInputSchema } from './ExchangeAccountWhereInputSchema';
import { ExchangeAccountListRelationFilterSchema } from './ExchangeAccountListRelationFilterSchema';
import { UserScalarRelationFilterSchema } from './UserScalarRelationFilterSchema';
import { UserWhereInputSchema } from './UserWhereInputSchema';
import { BotLogListRelationFilterSchema } from './BotLogListRelationFilterSchema';

export const BotWhereUniqueInputSchema: z.ZodType<Prisma.BotWhereUniqueInput> = z.union([
  z.object({
    id: z.number().int(),
    label: z.string()
  }),
  z.object({
    id: z.number().int(),
  }),
  z.object({
    label: z.string(),
  }),
])
.and(z.object({
  id: z.number().int().optional(),
  label: z.string().optional(),
  AND: z.union([ z.lazy(() => BotWhereInputSchema),z.lazy(() => BotWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => BotWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => BotWhereInputSchema),z.lazy(() => BotWhereInputSchema).array() ]).optional(),
  type: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  name: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  symbol: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  enabled: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
  logging: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
  template: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  timeframe: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  processing: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
  createdAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  settings: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  state: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  exchangeAccountId: z.union([ z.lazy(() => IntFilterSchema),z.number().int() ]).optional(),
  ownerId: z.union([ z.lazy(() => IntFilterSchema),z.number().int() ]).optional(),
  smartTrades: z.lazy(() => SmartTradeListRelationFilterSchema).optional(),
  exchangeAccount: z.union([ z.lazy(() => ExchangeAccountScalarRelationFilterSchema),z.lazy(() => ExchangeAccountWhereInputSchema) ]).optional(),
  additionalExchangeAccounts: z.lazy(() => ExchangeAccountListRelationFilterSchema).optional(),
  owner: z.union([ z.lazy(() => UserScalarRelationFilterSchema),z.lazy(() => UserWhereInputSchema) ]).optional(),
  logs: z.lazy(() => BotLogListRelationFilterSchema).optional()
}).strict()) as z.ZodType<Prisma.BotWhereUniqueInput>;

export default BotWhereUniqueInputSchema;
