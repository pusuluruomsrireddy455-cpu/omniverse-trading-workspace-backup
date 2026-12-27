import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';
import { SmartTradeUpdateWithoutOwnerInputSchema } from './SmartTradeUpdateWithoutOwnerInputSchema';
import { SmartTradeUncheckedUpdateWithoutOwnerInputSchema } from './SmartTradeUncheckedUpdateWithoutOwnerInputSchema';
import { SmartTradeCreateWithoutOwnerInputSchema } from './SmartTradeCreateWithoutOwnerInputSchema';
import { SmartTradeUncheckedCreateWithoutOwnerInputSchema } from './SmartTradeUncheckedCreateWithoutOwnerInputSchema';

export const SmartTradeUpsertWithWhereUniqueWithoutOwnerInputSchema: z.ZodType<Prisma.SmartTradeUpsertWithWhereUniqueWithoutOwnerInput> = z.object({
  where: z.lazy(() => SmartTradeWhereUniqueInputSchema),
  update: z.union([ z.lazy(() => SmartTradeUpdateWithoutOwnerInputSchema),z.lazy(() => SmartTradeUncheckedUpdateWithoutOwnerInputSchema) ]),
  create: z.union([ z.lazy(() => SmartTradeCreateWithoutOwnerInputSchema),z.lazy(() => SmartTradeUncheckedCreateWithoutOwnerInputSchema) ]),
}).strict() as z.ZodType<Prisma.SmartTradeUpsertWithWhereUniqueWithoutOwnerInput>;

export default SmartTradeUpsertWithWhereUniqueWithoutOwnerInputSchema;
