import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeWhereInputSchema } from './SmartTradeWhereInputSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { StringNullableFilterSchema } from './StringNullableFilterSchema';
import { IntFilterSchema } from './IntFilterSchema';
import { IntNullableFilterSchema } from './IntNullableFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';
import { OrderListRelationFilterSchema } from './OrderListRelationFilterSchema';
import { ExchangeAccountScalarRelationFilterSchema } from './ExchangeAccountScalarRelationFilterSchema';
import { ExchangeAccountWhereInputSchema } from './ExchangeAccountWhereInputSchema';
import { BotNullableScalarRelationFilterSchema } from './BotNullableScalarRelationFilterSchema';
import { BotWhereInputSchema } from './BotWhereInputSchema';
import { UserScalarRelationFilterSchema } from './UserScalarRelationFilterSchema';
import { UserWhereInputSchema } from './UserWhereInputSchema';

export const SmartTradeWhereUniqueInputSchema: z.ZodType<Prisma.SmartTradeWhereUniqueInput> = z.object({
  id: z.number().int()
})
.and(z.object({
  id: z.number().int().optional(),
  AND: z.union([ z.lazy(() => SmartTradeWhereInputSchema),z.lazy(() => SmartTradeWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => SmartTradeWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => SmartTradeWhereInputSchema),z.lazy(() => SmartTradeWhereInputSchema).array() ]).optional(),
  type: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  entryType: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  takeProfitType: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  symbol: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  ref: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  exchangeAccountId: z.union([ z.lazy(() => IntFilterSchema),z.number().int() ]).optional(),
  botId: z.union([ z.lazy(() => IntNullableFilterSchema),z.number().int() ]).optional().nullable(),
  ownerId: z.union([ z.lazy(() => IntFilterSchema),z.number().int() ]).optional(),
  createdAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  updatedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  orders: z.lazy(() => OrderListRelationFilterSchema).optional(),
  exchangeAccount: z.union([ z.lazy(() => ExchangeAccountScalarRelationFilterSchema),z.lazy(() => ExchangeAccountWhereInputSchema) ]).optional(),
  bot: z.union([ z.lazy(() => BotNullableScalarRelationFilterSchema),z.lazy(() => BotWhereInputSchema) ]).optional().nullable(),
  owner: z.union([ z.lazy(() => UserScalarRelationFilterSchema),z.lazy(() => UserWhereInputSchema) ]).optional(),
}).strict()) as z.ZodType<Prisma.SmartTradeWhereUniqueInput>;

export default SmartTradeWhereUniqueInputSchema;
