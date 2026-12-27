import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { SmartTradeIncludeSchema } from '../inputTypeSchemas/SmartTradeIncludeSchema'
import { SmartTradeWhereInputSchema } from '../inputTypeSchemas/SmartTradeWhereInputSchema'
import { SmartTradeOrderByWithRelationInputSchema } from '../inputTypeSchemas/SmartTradeOrderByWithRelationInputSchema'
import { SmartTradeWhereUniqueInputSchema } from '../inputTypeSchemas/SmartTradeWhereUniqueInputSchema'
import { SmartTradeScalarFieldEnumSchema } from '../inputTypeSchemas/SmartTradeScalarFieldEnumSchema'
import { OrderFindManyArgsSchema } from "../outputTypeSchemas/OrderFindManyArgsSchema"
import { ExchangeAccountArgsSchema } from "../outputTypeSchemas/ExchangeAccountArgsSchema"
import { BotArgsSchema } from "../outputTypeSchemas/BotArgsSchema"
import { UserArgsSchema } from "../outputTypeSchemas/UserArgsSchema"
import { SmartTradeCountOutputTypeArgsSchema } from "../outputTypeSchemas/SmartTradeCountOutputTypeArgsSchema"
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const SmartTradeSelectSchema: z.ZodType<Prisma.SmartTradeSelect> = z.object({
  id: z.boolean().optional(),
  type: z.boolean().optional(),
  entryType: z.boolean().optional(),
  takeProfitType: z.boolean().optional(),
  symbol: z.boolean().optional(),
  ref: z.boolean().optional(),
  exchangeAccountId: z.boolean().optional(),
  botId: z.boolean().optional(),
  ownerId: z.boolean().optional(),
  createdAt: z.boolean().optional(),
  updatedAt: z.boolean().optional(),
  orders: z.union([z.boolean(),z.lazy(() => OrderFindManyArgsSchema)]).optional(),
  exchangeAccount: z.union([z.boolean(),z.lazy(() => ExchangeAccountArgsSchema)]).optional(),
  bot: z.union([z.boolean(),z.lazy(() => BotArgsSchema)]).optional(),
  owner: z.union([z.boolean(),z.lazy(() => UserArgsSchema)]).optional(),
  _count: z.union([z.boolean(),z.lazy(() => SmartTradeCountOutputTypeArgsSchema)]).optional(),
}).strict()

export const SmartTradeFindFirstOrThrowArgsSchema: z.ZodType<Prisma.SmartTradeFindFirstOrThrowArgs> = z.object({
  select: SmartTradeSelectSchema.optional(),
  include: z.lazy(() => SmartTradeIncludeSchema).optional(),
  where: SmartTradeWhereInputSchema.optional(),
  orderBy: z.union([ SmartTradeOrderByWithRelationInputSchema.array(),SmartTradeOrderByWithRelationInputSchema ]).optional(),
  cursor: SmartTradeWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  distinct: z.union([ SmartTradeScalarFieldEnumSchema,SmartTradeScalarFieldEnumSchema.array() ]).optional(),
}).strict() as z.ZodType<Prisma.SmartTradeFindFirstOrThrowArgs>;

export default SmartTradeFindFirstOrThrowArgsSchema;
