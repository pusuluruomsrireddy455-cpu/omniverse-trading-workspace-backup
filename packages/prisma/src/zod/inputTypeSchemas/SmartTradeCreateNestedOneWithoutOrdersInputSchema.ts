import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeCreateWithoutOrdersInputSchema } from './SmartTradeCreateWithoutOrdersInputSchema';
import { SmartTradeUncheckedCreateWithoutOrdersInputSchema } from './SmartTradeUncheckedCreateWithoutOrdersInputSchema';
import { SmartTradeCreateOrConnectWithoutOrdersInputSchema } from './SmartTradeCreateOrConnectWithoutOrdersInputSchema';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';

export const SmartTradeCreateNestedOneWithoutOrdersInputSchema: z.ZodType<Prisma.SmartTradeCreateNestedOneWithoutOrdersInput> = z.object({
  create: z.union([ z.lazy(() => SmartTradeCreateWithoutOrdersInputSchema),z.lazy(() => SmartTradeUncheckedCreateWithoutOrdersInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => SmartTradeCreateOrConnectWithoutOrdersInputSchema).optional(),
  connect: z.lazy(() => SmartTradeWhereUniqueInputSchema).optional()
}).strict() as z.ZodType<Prisma.SmartTradeCreateNestedOneWithoutOrdersInput>;

export default SmartTradeCreateNestedOneWithoutOrdersInputSchema;
