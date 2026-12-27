import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ExchangeAccountFindManyArgsSchema } from "../outputTypeSchemas/ExchangeAccountFindManyArgsSchema"
import { SmartTradeFindManyArgsSchema } from "../outputTypeSchemas/SmartTradeFindManyArgsSchema"
import { BotFindManyArgsSchema } from "../outputTypeSchemas/BotFindManyArgsSchema"
import { UserCountOutputTypeArgsSchema } from "../outputTypeSchemas/UserCountOutputTypeArgsSchema"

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

export default UserSelectSchema;
