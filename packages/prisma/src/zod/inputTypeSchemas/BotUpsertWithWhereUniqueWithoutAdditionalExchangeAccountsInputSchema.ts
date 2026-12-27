import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';
import { BotUpdateWithoutAdditionalExchangeAccountsInputSchema } from './BotUpdateWithoutAdditionalExchangeAccountsInputSchema';
import { BotUncheckedUpdateWithoutAdditionalExchangeAccountsInputSchema } from './BotUncheckedUpdateWithoutAdditionalExchangeAccountsInputSchema';
import { BotCreateWithoutAdditionalExchangeAccountsInputSchema } from './BotCreateWithoutAdditionalExchangeAccountsInputSchema';
import { BotUncheckedCreateWithoutAdditionalExchangeAccountsInputSchema } from './BotUncheckedCreateWithoutAdditionalExchangeAccountsInputSchema';

export const BotUpsertWithWhereUniqueWithoutAdditionalExchangeAccountsInputSchema: z.ZodType<Prisma.BotUpsertWithWhereUniqueWithoutAdditionalExchangeAccountsInput> = z.object({
  where: z.lazy(() => BotWhereUniqueInputSchema),
  update: z.union([ z.lazy(() => BotUpdateWithoutAdditionalExchangeAccountsInputSchema),z.lazy(() => BotUncheckedUpdateWithoutAdditionalExchangeAccountsInputSchema) ]),
  create: z.union([ z.lazy(() => BotCreateWithoutAdditionalExchangeAccountsInputSchema),z.lazy(() => BotUncheckedCreateWithoutAdditionalExchangeAccountsInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotUpsertWithWhereUniqueWithoutAdditionalExchangeAccountsInput>;

export default BotUpsertWithWhereUniqueWithoutAdditionalExchangeAccountsInputSchema;
