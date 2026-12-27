import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeScalarWhereInputSchema } from './SmartTradeScalarWhereInputSchema';
import { SmartTradeUpdateManyMutationInputSchema } from './SmartTradeUpdateManyMutationInputSchema';
import { SmartTradeUncheckedUpdateManyWithoutExchangeAccountInputSchema } from './SmartTradeUncheckedUpdateManyWithoutExchangeAccountInputSchema';

export const SmartTradeUpdateManyWithWhereWithoutExchangeAccountInputSchema: z.ZodType<Prisma.SmartTradeUpdateManyWithWhereWithoutExchangeAccountInput> = z.object({
  where: z.lazy(() => SmartTradeScalarWhereInputSchema),
  data: z.union([ z.lazy(() => SmartTradeUpdateManyMutationInputSchema),z.lazy(() => SmartTradeUncheckedUpdateManyWithoutExchangeAccountInputSchema) ]),
}).strict() as z.ZodType<Prisma.SmartTradeUpdateManyWithWhereWithoutExchangeAccountInput>;

export default SmartTradeUpdateManyWithWhereWithoutExchangeAccountInputSchema;
