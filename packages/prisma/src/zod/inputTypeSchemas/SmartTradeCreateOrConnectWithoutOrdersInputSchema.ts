import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';
import { SmartTradeCreateWithoutOrdersInputSchema } from './SmartTradeCreateWithoutOrdersInputSchema';
import { SmartTradeUncheckedCreateWithoutOrdersInputSchema } from './SmartTradeUncheckedCreateWithoutOrdersInputSchema';

export const SmartTradeCreateOrConnectWithoutOrdersInputSchema: z.ZodType<Prisma.SmartTradeCreateOrConnectWithoutOrdersInput> = z.object({
  where: z.lazy(() => SmartTradeWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => SmartTradeCreateWithoutOrdersInputSchema),z.lazy(() => SmartTradeUncheckedCreateWithoutOrdersInputSchema) ]),
}).strict() as z.ZodType<Prisma.SmartTradeCreateOrConnectWithoutOrdersInput>;

export default SmartTradeCreateOrConnectWithoutOrdersInputSchema;
