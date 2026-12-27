import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeScalarWhereInputSchema } from './SmartTradeScalarWhereInputSchema';
import { SmartTradeUpdateManyMutationInputSchema } from './SmartTradeUpdateManyMutationInputSchema';
import { SmartTradeUncheckedUpdateManyWithoutBotInputSchema } from './SmartTradeUncheckedUpdateManyWithoutBotInputSchema';

export const SmartTradeUpdateManyWithWhereWithoutBotInputSchema: z.ZodType<Prisma.SmartTradeUpdateManyWithWhereWithoutBotInput> = z.object({
  where: z.lazy(() => SmartTradeScalarWhereInputSchema),
  data: z.union([ z.lazy(() => SmartTradeUpdateManyMutationInputSchema),z.lazy(() => SmartTradeUncheckedUpdateManyWithoutBotInputSchema) ]),
}).strict() as z.ZodType<Prisma.SmartTradeUpdateManyWithWhereWithoutBotInput>;

export default SmartTradeUpdateManyWithWhereWithoutBotInputSchema;
