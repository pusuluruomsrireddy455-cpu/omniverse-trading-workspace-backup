import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeUpdateWithoutOrdersInputSchema } from './SmartTradeUpdateWithoutOrdersInputSchema';
import { SmartTradeUncheckedUpdateWithoutOrdersInputSchema } from './SmartTradeUncheckedUpdateWithoutOrdersInputSchema';
import { SmartTradeCreateWithoutOrdersInputSchema } from './SmartTradeCreateWithoutOrdersInputSchema';
import { SmartTradeUncheckedCreateWithoutOrdersInputSchema } from './SmartTradeUncheckedCreateWithoutOrdersInputSchema';
import { SmartTradeWhereInputSchema } from './SmartTradeWhereInputSchema';

export const SmartTradeUpsertWithoutOrdersInputSchema: z.ZodType<Prisma.SmartTradeUpsertWithoutOrdersInput> = z.object({
  update: z.union([ z.lazy(() => SmartTradeUpdateWithoutOrdersInputSchema),z.lazy(() => SmartTradeUncheckedUpdateWithoutOrdersInputSchema) ]),
  create: z.union([ z.lazy(() => SmartTradeCreateWithoutOrdersInputSchema),z.lazy(() => SmartTradeUncheckedCreateWithoutOrdersInputSchema) ]),
  where: z.lazy(() => SmartTradeWhereInputSchema).optional()
}).strict() as z.ZodType<Prisma.SmartTradeUpsertWithoutOrdersInput>;

export default SmartTradeUpsertWithoutOrdersInputSchema;
