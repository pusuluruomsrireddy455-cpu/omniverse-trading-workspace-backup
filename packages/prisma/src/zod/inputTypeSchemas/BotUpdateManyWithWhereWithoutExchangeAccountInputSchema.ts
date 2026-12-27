import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotScalarWhereInputSchema } from './BotScalarWhereInputSchema';
import { BotUpdateManyMutationInputSchema } from './BotUpdateManyMutationInputSchema';
import { BotUncheckedUpdateManyWithoutExchangeAccountInputSchema } from './BotUncheckedUpdateManyWithoutExchangeAccountInputSchema';

export const BotUpdateManyWithWhereWithoutExchangeAccountInputSchema: z.ZodType<Prisma.BotUpdateManyWithWhereWithoutExchangeAccountInput> = z.object({
  where: z.lazy(() => BotScalarWhereInputSchema),
  data: z.union([ z.lazy(() => BotUpdateManyMutationInputSchema),z.lazy(() => BotUncheckedUpdateManyWithoutExchangeAccountInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotUpdateManyWithWhereWithoutExchangeAccountInput>;

export default BotUpdateManyWithWhereWithoutExchangeAccountInputSchema;
