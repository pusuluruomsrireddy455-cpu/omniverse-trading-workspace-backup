import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { UserIncludeSchema } from '../inputTypeSchemas/UserIncludeSchema'
import { UserWhereUniqueInputSchema } from '../inputTypeSchemas/UserWhereUniqueInputSchema'
import { ExchangeAccountFindManyArgsSchema } from "../outputTypeSchemas/ExchangeAccountFindManyArgsSchema"
import { SmartTradeFindManyArgsSchema } from "../outputTypeSchemas/SmartTradeFindManyArgsSchema"
import { BotFindManyArgsSchema } from "../outputTypeSchemas/BotFindManyArgsSchema"
import { UserCountOutputTypeArgsSchema } from "../outputTypeSchemas/UserCountOutputTypeArgsSchema"
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const UserSelectSchema: z.ZodType<Prisma.UserSelect> = z.object({
  id: z.boolean().optional(),
  email: z.boolean().optional(),
  displayName: z.boolean().optional(),
  role: z.boolean().optional(),
  exchangeAccounts: z.union([z.boolean(),z.lazy(() => ExchangeAccountFindManyArgsSchema)]).optional(),
  smartTrades: z.union([z.boolean(),z.lazy(() => SmartTradeFindManyArgsSchema)]).optional(),
  bots: z.union([z.boolean(),z.lazy(() => BotFindManyArgsSchema)]).optional(),
  _count: z.union([z.boolean(),z.lazy(() => UserCountOutputTypeArgsSchema)]).optional(),
}).strict()

export const UserFindUniqueOrThrowArgsSchema: z.ZodType<Prisma.UserFindUniqueOrThrowArgs> = z.object({
  select: UserSelectSchema.optional(),
  include: z.lazy(() => UserIncludeSchema).optional(),
  where: UserWhereUniqueInputSchema,
}).strict() as z.ZodType<Prisma.UserFindUniqueOrThrowArgs>;

export default UserFindUniqueOrThrowArgsSchema;
