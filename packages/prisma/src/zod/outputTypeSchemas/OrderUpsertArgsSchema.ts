import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { OrderIncludeSchema } from '../inputTypeSchemas/OrderIncludeSchema'
import { OrderWhereUniqueInputSchema } from '../inputTypeSchemas/OrderWhereUniqueInputSchema'
import { OrderCreateInputSchema } from '../inputTypeSchemas/OrderCreateInputSchema'
import { OrderUncheckedCreateInputSchema } from '../inputTypeSchemas/OrderUncheckedCreateInputSchema'
import { OrderUpdateInputSchema } from '../inputTypeSchemas/OrderUpdateInputSchema'
import { OrderUncheckedUpdateInputSchema } from '../inputTypeSchemas/OrderUncheckedUpdateInputSchema'
import { ExchangeAccountArgsSchema } from "../outputTypeSchemas/ExchangeAccountArgsSchema"
import { SmartTradeArgsSchema } from "../outputTypeSchemas/SmartTradeArgsSchema"
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const OrderSelectSchema: z.ZodType<Prisma.OrderSelect> = z.object({
  id: z.boolean().optional(),
  status: z.boolean().optional(),
  type: z.boolean().optional(),
  entityType: z.boolean().optional(),
  side: z.boolean().optional(),
  price: z.boolean().optional(),
  stopPrice: z.boolean().optional(),
  relativePrice: z.boolean().optional(),
  filledPrice: z.boolean().optional(),
  fee: z.boolean().optional(),
  symbol: z.boolean().optional(),
  exchangeAccountId: z.boolean().optional(),
  exchangeOrderId: z.boolean().optional(),
  quantity: z.boolean().optional(),
  smartTradeId: z.boolean().optional(),
  createdAt: z.boolean().optional(),
  placedAt: z.boolean().optional(),
  syncedAt: z.boolean().optional(),
  filledAt: z.boolean().optional(),
  updatedAt: z.boolean().optional(),
  exchangeAccount: z.union([z.boolean(),z.lazy(() => ExchangeAccountArgsSchema)]).optional(),
  smartTrade: z.union([z.boolean(),z.lazy(() => SmartTradeArgsSchema)]).optional(),
}).strict()

export const OrderUpsertArgsSchema: z.ZodType<Prisma.OrderUpsertArgs> = z.object({
  select: OrderSelectSchema.optional(),
  include: z.lazy(() => OrderIncludeSchema).optional(),
  where: OrderWhereUniqueInputSchema,
  create: z.union([ OrderCreateInputSchema,OrderUncheckedCreateInputSchema ]),
  update: z.union([ OrderUpdateInputSchema,OrderUncheckedUpdateInputSchema ]),
}).strict() as z.ZodType<Prisma.OrderUpsertArgs>;

export default OrderUpsertArgsSchema;
