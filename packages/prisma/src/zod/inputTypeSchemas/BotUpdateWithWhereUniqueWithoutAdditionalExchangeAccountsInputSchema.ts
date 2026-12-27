import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';
import { BotUpdateWithoutAdditionalExchangeAccountsInputSchema } from './BotUpdateWithoutAdditionalExchangeAccountsInputSchema';
import { BotUncheckedUpdateWithoutAdditionalExchangeAccountsInputSchema } from './BotUncheckedUpdateWithoutAdditionalExchangeAccountsInputSchema';

export const BotUpdateWithWhereUniqueWithoutAdditionalExchangeAccountsInputSchema: z.ZodType<Prisma.BotUpdateWithWhereUniqueWithoutAdditionalExchangeAccountsInput> = z.object({
  where: z.lazy(() => BotWhereUniqueInputSchema),
  data: z.union([ z.lazy(() => BotUpdateWithoutAdditionalExchangeAccountsInputSchema),z.lazy(() => BotUncheckedUpdateWithoutAdditionalExchangeAccountsInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotUpdateWithWhereUniqueWithoutAdditionalExchangeAccountsInput>;

export default BotUpdateWithWhereUniqueWithoutAdditionalExchangeAccountsInputSchema;
