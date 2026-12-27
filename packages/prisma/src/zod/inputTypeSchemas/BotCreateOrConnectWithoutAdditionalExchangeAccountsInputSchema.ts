import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';
import { BotCreateWithoutAdditionalExchangeAccountsInputSchema } from './BotCreateWithoutAdditionalExchangeAccountsInputSchema';
import { BotUncheckedCreateWithoutAdditionalExchangeAccountsInputSchema } from './BotUncheckedCreateWithoutAdditionalExchangeAccountsInputSchema';

export const BotCreateOrConnectWithoutAdditionalExchangeAccountsInputSchema: z.ZodType<Prisma.BotCreateOrConnectWithoutAdditionalExchangeAccountsInput> = z.object({
  where: z.lazy(() => BotWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => BotCreateWithoutAdditionalExchangeAccountsInputSchema),z.lazy(() => BotUncheckedCreateWithoutAdditionalExchangeAccountsInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotCreateOrConnectWithoutAdditionalExchangeAccountsInput>;

export default BotCreateOrConnectWithoutAdditionalExchangeAccountsInputSchema;
