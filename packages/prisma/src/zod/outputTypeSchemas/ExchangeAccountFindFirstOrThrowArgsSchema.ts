import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ExchangeAccountIncludeSchema } from '../inputTypeSchemas/ExchangeAccountIncludeSchema'
import { ExchangeAccountWhereInputSchema } from '../inputTypeSchemas/ExchangeAccountWhereInputSchema'
import { ExchangeAccountOrderByWithRelationInputSchema } from '../inputTypeSchemas/ExchangeAccountOrderByWithRelationInputSchema'
import { ExchangeAccountWhereUniqueInputSchema } from '../inputTypeSchemas/ExchangeAccountWhereUniqueInputSchema'
import { ExchangeAccountScalarFieldEnumSchema } from '../inputTypeSchemas/ExchangeAccountScalarFieldEnumSchema'
import { UserArgsSchema } from "../outputTypeSchemas/UserArgsSchema"
import { SmartTradeFindManyArgsSchema } from "../outputTypeSchemas/SmartTradeFindManyArgsSchema"
import { OrderFindManyArgsSchema } from "../outputTypeSchemas/OrderFindManyArgsSchema"
import { BotFindManyArgsSchema } from "../outputTypeSchemas/BotFindManyArgsSchema"
import { ExchangeAccountCountOutputTypeArgsSchema } from "../outputTypeSchemas/ExchangeAccountCountOutputTypeArgsSchema"
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const ExchangeAccountSelectSchema: z.ZodType<Prisma.ExchangeAccountSelect> = z.object({
  id: z.boolean().optional(),
  name: z.boolean().optional(),
  label: z.boolean().optional(),
  exchangeCode: z.boolean().optional(),
  apiKey: z.boolean().optional(),
  secretKey: z.boolean().optional(),
  password: z.boolean().optional(),
  isDemoAccount: z.boolean().optional(),
  isPaperAccount: z.boolean().optional(),
  ownerId: z.boolean().optional(),
  createdAt: z.boolean().optional(),
  updatedAt: z.boolean().optional(),
  expired: z.boolean().optional(),
  owner: z.union([z.boolean(),z.lazy(() => UserArgsSchema)]).optional(),
  smartTrades: z.union([z.boolean(),z.lazy(() => SmartTradeFindManyArgsSchema)]).optional(),
  orders: z.union([z.boolean(),z.lazy(() => OrderFindManyArgsSchema)]).optional(),
  primaryBots: z.union([z.boolean(),z.lazy(() => BotFindManyArgsSchema)]).optional(),
  bots: z.union([z.boolean(),z.lazy(() => BotFindManyArgsSchema)]).optional(),
  _count: z.union([z.boolean(),z.lazy(() => ExchangeAccountCountOutputTypeArgsSchema)]).optional(),
}).strict()

export const ExchangeAccountFindFirstOrThrowArgsSchema: z.ZodType<Prisma.ExchangeAccountFindFirstOrThrowArgs> = z.object({
  select: ExchangeAccountSelectSchema.optional(),
  include: z.lazy(() => ExchangeAccountIncludeSchema).optional(),
  where: ExchangeAccountWhereInputSchema.optional(),
  orderBy: z.union([ ExchangeAccountOrderByWithRelationInputSchema.array(),ExchangeAccountOrderByWithRelationInputSchema ]).optional(),
  cursor: ExchangeAccountWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  distinct: z.union([ ExchangeAccountScalarFieldEnumSchema,ExchangeAccountScalarFieldEnumSchema.array() ]).optional(),
}).strict() as z.ZodType<Prisma.ExchangeAccountFindFirstOrThrowArgs>;

export default ExchangeAccountFindFirstOrThrowArgsSchema;
