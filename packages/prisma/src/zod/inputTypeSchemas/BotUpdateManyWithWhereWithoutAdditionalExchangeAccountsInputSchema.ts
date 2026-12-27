import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotScalarWhereInputSchema } from './BotScalarWhereInputSchema';
import { BotUpdateManyMutationInputSchema } from './BotUpdateManyMutationInputSchema';
import { BotUncheckedUpdateManyWithoutAdditionalExchangeAccountsInputSchema } from './BotUncheckedUpdateManyWithoutAdditionalExchangeAccountsInputSchema';

export const BotUpdateManyWithWhereWithoutAdditionalExchangeAccountsInputSchema: z.ZodType<Prisma.BotUpdateManyWithWhereWithoutAdditionalExchangeAccountsInput> = z.object({
  where: z.lazy(() => BotScalarWhereInputSchema),
  data: z.union([ z.lazy(() => BotUpdateManyMutationInputSchema),z.lazy(() => BotUncheckedUpdateManyWithoutAdditionalExchangeAccountsInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotUpdateManyWithWhereWithoutAdditionalExchangeAccountsInput>;

export default BotUpdateManyWithWhereWithoutAdditionalExchangeAccountsInputSchema;
