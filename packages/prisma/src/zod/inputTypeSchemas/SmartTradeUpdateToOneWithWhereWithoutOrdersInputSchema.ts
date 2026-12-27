import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeWhereInputSchema } from './SmartTradeWhereInputSchema';
import { SmartTradeUpdateWithoutOrdersInputSchema } from './SmartTradeUpdateWithoutOrdersInputSchema';
import { SmartTradeUncheckedUpdateWithoutOrdersInputSchema } from './SmartTradeUncheckedUpdateWithoutOrdersInputSchema';

export const SmartTradeUpdateToOneWithWhereWithoutOrdersInputSchema: z.ZodType<Prisma.SmartTradeUpdateToOneWithWhereWithoutOrdersInput> = z.object({
  where: z.lazy(() => SmartTradeWhereInputSchema).optional(),
  data: z.union([ z.lazy(() => SmartTradeUpdateWithoutOrdersInputSchema),z.lazy(() => SmartTradeUncheckedUpdateWithoutOrdersInputSchema) ]),
}).strict() as z.ZodType<Prisma.SmartTradeUpdateToOneWithWhereWithoutOrdersInput>;

export default SmartTradeUpdateToOneWithWhereWithoutOrdersInputSchema;
