import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeCreateWithoutOrdersInputSchema } from './SmartTradeCreateWithoutOrdersInputSchema';
import { SmartTradeUncheckedCreateWithoutOrdersInputSchema } from './SmartTradeUncheckedCreateWithoutOrdersInputSchema';
import { SmartTradeCreateOrConnectWithoutOrdersInputSchema } from './SmartTradeCreateOrConnectWithoutOrdersInputSchema';
import { SmartTradeUpsertWithoutOrdersInputSchema } from './SmartTradeUpsertWithoutOrdersInputSchema';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';
import { SmartTradeUpdateToOneWithWhereWithoutOrdersInputSchema } from './SmartTradeUpdateToOneWithWhereWithoutOrdersInputSchema';
import { SmartTradeUpdateWithoutOrdersInputSchema } from './SmartTradeUpdateWithoutOrdersInputSchema';
import { SmartTradeUncheckedUpdateWithoutOrdersInputSchema } from './SmartTradeUncheckedUpdateWithoutOrdersInputSchema';

export const SmartTradeUpdateOneRequiredWithoutOrdersNestedInputSchema: z.ZodType<Prisma.SmartTradeUpdateOneRequiredWithoutOrdersNestedInput> = z.object({
  create: z.union([ z.lazy(() => SmartTradeCreateWithoutOrdersInputSchema),z.lazy(() => SmartTradeUncheckedCreateWithoutOrdersInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => SmartTradeCreateOrConnectWithoutOrdersInputSchema).optional(),
  upsert: z.lazy(() => SmartTradeUpsertWithoutOrdersInputSchema).optional(),
  connect: z.lazy(() => SmartTradeWhereUniqueInputSchema).optional(),
  update: z.union([ z.lazy(() => SmartTradeUpdateToOneWithWhereWithoutOrdersInputSchema),z.lazy(() => SmartTradeUpdateWithoutOrdersInputSchema),z.lazy(() => SmartTradeUncheckedUpdateWithoutOrdersInputSchema) ]).optional(),
}).strict() as z.ZodType<Prisma.SmartTradeUpdateOneRequiredWithoutOrdersNestedInput>;

export default SmartTradeUpdateOneRequiredWithoutOrdersNestedInputSchema;
