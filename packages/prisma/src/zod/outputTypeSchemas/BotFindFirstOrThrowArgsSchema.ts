import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotIncludeSchema } from '../inputTypeSchemas/BotIncludeSchema'
import { BotWhereInputSchema } from '../inputTypeSchemas/BotWhereInputSchema'
import { BotOrderByWithRelationInputSchema } from '../inputTypeSchemas/BotOrderByWithRelationInputSchema'
import { BotWhereUniqueInputSchema } from '../inputTypeSchemas/BotWhereUniqueInputSchema'
import { BotScalarFieldEnumSchema } from '../inputTypeSchemas/BotScalarFieldEnumSchema'
import { SmartTradeFindManyArgsSchema } from "../outputTypeSchemas/SmartTradeFindManyArgsSchema"
import { ExchangeAccountArgsSchema } from "../outputTypeSchemas/ExchangeAccountArgsSchema"
import { ExchangeAccountFindManyArgsSchema } from "../outputTypeSchemas/ExchangeAccountFindManyArgsSchema"
import { UserArgsSchema } from "../outputTypeSchemas/UserArgsSchema"
import { BotLogFindManyArgsSchema } from "../outputTypeSchemas/BotLogFindManyArgsSchema"
import { BotCountOutputTypeArgsSchema } from "../outputTypeSchemas/BotCountOutputTypeArgsSchema"
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const BotSelectSchema: z.ZodType<Prisma.BotSelect> = z.object({
  id: z.boolean().optional(),
  type: z.boolean().optional(),
  name: z.boolean().optional(),
  label: z.boolean().optional(),
  symbol: z.boolean().optional(),
  enabled: z.boolean().optional(),
  logging: z.boolean().optional(),
  template: z.boolean().optional(),
  timeframe: z.boolean().optional(),
  processing: z.boolean().optional(),
  createdAt: z.boolean().optional(),
  settings: z.boolean().optional(),
  state: z.boolean().optional(),
  exchangeAccountId: z.boolean().optional(),
  ownerId: z.boolean().optional(),
  smartTrades: z.union([z.boolean(),z.lazy(() => SmartTradeFindManyArgsSchema)]).optional(),
  exchangeAccount: z.union([z.boolean(),z.lazy(() => ExchangeAccountArgsSchema)]).optional(),
  additionalExchangeAccounts: z.union([z.boolean(),z.lazy(() => ExchangeAccountFindManyArgsSchema)]).optional(),
  owner: z.union([z.boolean(),z.lazy(() => UserArgsSchema)]).optional(),
  logs: z.union([z.boolean(),z.lazy(() => BotLogFindManyArgsSchema)]).optional(),
  _count: z.union([z.boolean(),z.lazy(() => BotCountOutputTypeArgsSchema)]).optional(),
}).strict()

export const BotFindFirstOrThrowArgsSchema: z.ZodType<Prisma.BotFindFirstOrThrowArgs> = z.object({
  select: BotSelectSchema.optional(),
  include: z.lazy(() => BotIncludeSchema).optional(),
  where: BotWhereInputSchema.optional(),
  orderBy: z.union([ BotOrderByWithRelationInputSchema.array(),BotOrderByWithRelationInputSchema ]).optional(),
  cursor: BotWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  distinct: z.union([ BotScalarFieldEnumSchema,BotScalarFieldEnumSchema.array() ]).optional(),
}).strict() as z.ZodType<Prisma.BotFindFirstOrThrowArgs>;

export default BotFindFirstOrThrowArgsSchema;
