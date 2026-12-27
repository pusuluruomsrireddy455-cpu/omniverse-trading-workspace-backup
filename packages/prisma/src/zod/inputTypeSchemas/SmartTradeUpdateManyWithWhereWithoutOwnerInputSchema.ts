import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeScalarWhereInputSchema } from './SmartTradeScalarWhereInputSchema';
import { SmartTradeUpdateManyMutationInputSchema } from './SmartTradeUpdateManyMutationInputSchema';
import { SmartTradeUncheckedUpdateManyWithoutOwnerInputSchema } from './SmartTradeUncheckedUpdateManyWithoutOwnerInputSchema';

export const SmartTradeUpdateManyWithWhereWithoutOwnerInputSchema: z.ZodType<Prisma.SmartTradeUpdateManyWithWhereWithoutOwnerInput> = z.object({
  where: z.lazy(() => SmartTradeScalarWhereInputSchema),
  data: z.union([ z.lazy(() => SmartTradeUpdateManyMutationInputSchema),z.lazy(() => SmartTradeUncheckedUpdateManyWithoutOwnerInputSchema) ]),
}).strict() as z.ZodType<Prisma.SmartTradeUpdateManyWithWhereWithoutOwnerInput>;

export default SmartTradeUpdateManyWithWhereWithoutOwnerInputSchema;
