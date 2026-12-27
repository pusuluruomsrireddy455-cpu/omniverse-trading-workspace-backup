import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotIncludeSchema } from '../inputTypeSchemas/BotIncludeSchema'
import { BotCreateInputSchema } from '../inputTypeSchemas/BotCreateInputSchema'
import { BotUncheckedCreateInputSchema } from '../inputTypeSchemas/BotUncheckedCreateInputSchema'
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

export const BotCreateArgsSchema: z.ZodType<Prisma.BotCreateArgs> = z.object({
  select: BotSelectSchema.optional(),
  include: z.lazy(() => BotIncludeSchema).optional(),
  data: z.union([ BotCreateInputSchema,BotUncheckedCreateInputSchema ]),
}).strict() as z.ZodType<Prisma.BotCreateArgs>;

export default BotCreateArgsSchema;
