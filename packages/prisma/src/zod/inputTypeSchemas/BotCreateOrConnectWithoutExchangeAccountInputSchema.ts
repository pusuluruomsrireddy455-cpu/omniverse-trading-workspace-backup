import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';
import { BotCreateWithoutExchangeAccountInputSchema } from './BotCreateWithoutExchangeAccountInputSchema';
import { BotUncheckedCreateWithoutExchangeAccountInputSchema } from './BotUncheckedCreateWithoutExchangeAccountInputSchema';

export const BotCreateOrConnectWithoutExchangeAccountInputSchema: z.ZodType<Prisma.BotCreateOrConnectWithoutExchangeAccountInput> = z.object({
  where: z.lazy(() => BotWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => BotCreateWithoutExchangeAccountInputSchema),z.lazy(() => BotUncheckedCreateWithoutExchangeAccountInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotCreateOrConnectWithoutExchangeAccountInput>;

export default BotCreateOrConnectWithoutExchangeAccountInputSchema;
