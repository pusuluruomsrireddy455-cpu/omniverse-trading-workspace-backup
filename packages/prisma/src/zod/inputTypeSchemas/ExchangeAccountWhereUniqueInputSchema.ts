import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountWhereInputSchema } from './ExchangeAccountWhereInputSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { StringNullableFilterSchema } from './StringNullableFilterSchema';
import { BoolFilterSchema } from './BoolFilterSchema';
import { IntFilterSchema } from './IntFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';
import { UserScalarRelationFilterSchema } from './UserScalarRelationFilterSchema';
import { UserWhereInputSchema } from './UserWhereInputSchema';
import { SmartTradeListRelationFilterSchema } from './SmartTradeListRelationFilterSchema';
import { OrderListRelationFilterSchema } from './OrderListRelationFilterSchema';
import { BotListRelationFilterSchema } from './BotListRelationFilterSchema';

export const ExchangeAccountWhereUniqueInputSchema: z.ZodType<Prisma.ExchangeAccountWhereUniqueInput> = z.union([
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
  AND: z.union([ z.lazy(() => ExchangeAccountWhereInputSchema),z.lazy(() => ExchangeAccountWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => ExchangeAccountWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => ExchangeAccountWhereInputSchema),z.lazy(() => ExchangeAccountWhereInputSchema).array() ]).optional(),
  name: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  exchangeCode: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  apiKey: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  secretKey: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  password: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  isDemoAccount: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
  isPaperAccount: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
  ownerId: z.union([ z.lazy(() => IntFilterSchema),z.number().int() ]).optional(),
  createdAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  updatedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  expired: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
  owner: z.union([ z.lazy(() => UserScalarRelationFilterSchema),z.lazy(() => UserWhereInputSchema) ]).optional(),
  smartTrades: z.lazy(() => SmartTradeListRelationFilterSchema).optional(),
  orders: z.lazy(() => OrderListRelationFilterSchema).optional(),
  primaryBots: z.lazy(() => BotListRelationFilterSchema).optional(),
  bots: z.lazy(() => BotListRelationFilterSchema).optional()
}).strict()) as z.ZodType<Prisma.ExchangeAccountWhereUniqueInput>;

export default ExchangeAccountWhereUniqueInputSchema;
