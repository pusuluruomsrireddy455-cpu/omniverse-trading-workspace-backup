import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { OrderIncludeSchema } from '../inputTypeSchemas/OrderIncludeSchema'
import { OrderWhereInputSchema } from '../inputTypeSchemas/OrderWhereInputSchema'
import { OrderOrderByWithRelationInputSchema } from '../inputTypeSchemas/OrderOrderByWithRelationInputSchema'
import { OrderWhereUniqueInputSchema } from '../inputTypeSchemas/OrderWhereUniqueInputSchema'
import { OrderScalarFieldEnumSchema } from '../inputTypeSchemas/OrderScalarFieldEnumSchema'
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

export const OrderFindFirstOrThrowArgsSchema: z.ZodType<Prisma.OrderFindFirstOrThrowArgs> = z.object({
  select: OrderSelectSchema.optional(),
  include: z.lazy(() => OrderIncludeSchema).optional(),
  where: OrderWhereInputSchema.optional(),
  orderBy: z.union([ OrderOrderByWithRelationInputSchema.array(),OrderOrderByWithRelationInputSchema ]).optional(),
  cursor: OrderWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  distinct: z.union([ OrderScalarFieldEnumSchema,OrderScalarFieldEnumSchema.array() ]).optional(),
}).strict() as z.ZodType<Prisma.OrderFindFirstOrThrowArgs>;

export default OrderFindFirstOrThrowArgsSchema;
