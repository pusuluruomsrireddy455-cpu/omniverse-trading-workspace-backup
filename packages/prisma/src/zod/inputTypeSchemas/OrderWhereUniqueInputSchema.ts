import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderWhereInputSchema } from './OrderWhereInputSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { FloatNullableFilterSchema } from './FloatNullableFilterSchema';
import { IntFilterSchema } from './IntFilterSchema';
import { StringNullableFilterSchema } from './StringNullableFilterSchema';
import { FloatFilterSchema } from './FloatFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';
import { DateTimeNullableFilterSchema } from './DateTimeNullableFilterSchema';
import { ExchangeAccountScalarRelationFilterSchema } from './ExchangeAccountScalarRelationFilterSchema';
import { ExchangeAccountWhereInputSchema } from './ExchangeAccountWhereInputSchema';
import { SmartTradeScalarRelationFilterSchema } from './SmartTradeScalarRelationFilterSchema';
import { SmartTradeWhereInputSchema } from './SmartTradeWhereInputSchema';

export const OrderWhereUniqueInputSchema: z.ZodType<Prisma.OrderWhereUniqueInput> = z.object({
  id: z.number().int()
})
.and(z.object({
  id: z.number().int().optional(),
  AND: z.union([ z.lazy(() => OrderWhereInputSchema),z.lazy(() => OrderWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => OrderWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => OrderWhereInputSchema),z.lazy(() => OrderWhereInputSchema).array() ]).optional(),
  status: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  type: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  entityType: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  side: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  price: z.union([ z.lazy(() => FloatNullableFilterSchema),z.number() ]).optional().nullable(),
  stopPrice: z.union([ z.lazy(() => FloatNullableFilterSchema),z.number() ]).optional().nullable(),
  relativePrice: z.union([ z.lazy(() => FloatNullableFilterSchema),z.number() ]).optional().nullable(),
  filledPrice: z.union([ z.lazy(() => FloatNullableFilterSchema),z.number() ]).optional().nullable(),
  fee: z.union([ z.lazy(() => FloatNullableFilterSchema),z.number() ]).optional().nullable(),
  symbol: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  exchangeAccountId: z.union([ z.lazy(() => IntFilterSchema),z.number().int() ]).optional(),
  exchangeOrderId: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  quantity: z.union([ z.lazy(() => FloatFilterSchema),z.number() ]).optional(),
  smartTradeId: z.union([ z.lazy(() => IntFilterSchema),z.number().int() ]).optional(),
  createdAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  placedAt: z.union([ z.lazy(() => DateTimeNullableFilterSchema),z.coerce.date() ]).optional().nullable(),
  syncedAt: z.union([ z.lazy(() => DateTimeNullableFilterSchema),z.coerce.date() ]).optional().nullable(),
  filledAt: z.union([ z.lazy(() => DateTimeNullableFilterSchema),z.coerce.date() ]).optional().nullable(),
  updatedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  exchangeAccount: z.union([ z.lazy(() => ExchangeAccountScalarRelationFilterSchema),z.lazy(() => ExchangeAccountWhereInputSchema) ]).optional(),
  smartTrade: z.union([ z.lazy(() => SmartTradeScalarRelationFilterSchema),z.lazy(() => SmartTradeWhereInputSchema) ]).optional(),
}).strict()) as z.ZodType<Prisma.OrderWhereUniqueInput>;

export default OrderWhereUniqueInputSchema;
