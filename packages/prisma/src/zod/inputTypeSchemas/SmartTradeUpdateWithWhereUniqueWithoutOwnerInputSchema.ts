import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';
import { SmartTradeUpdateWithoutOwnerInputSchema } from './SmartTradeUpdateWithoutOwnerInputSchema';
import { SmartTradeUncheckedUpdateWithoutOwnerInputSchema } from './SmartTradeUncheckedUpdateWithoutOwnerInputSchema';

export const SmartTradeUpdateWithWhereUniqueWithoutOwnerInputSchema: z.ZodType<Prisma.SmartTradeUpdateWithWhereUniqueWithoutOwnerInput> = z.object({
  where: z.lazy(() => SmartTradeWhereUniqueInputSchema),
  data: z.union([ z.lazy(() => SmartTradeUpdateWithoutOwnerInputSchema),z.lazy(() => SmartTradeUncheckedUpdateWithoutOwnerInputSchema) ]),
}).strict() as z.ZodType<Prisma.SmartTradeUpdateWithWhereUniqueWithoutOwnerInput>;

export default SmartTradeUpdateWithWhereUniqueWithoutOwnerInputSchema;
