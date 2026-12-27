import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';
import { SmartTradeCreateWithoutOwnerInputSchema } from './SmartTradeCreateWithoutOwnerInputSchema';
import { SmartTradeUncheckedCreateWithoutOwnerInputSchema } from './SmartTradeUncheckedCreateWithoutOwnerInputSchema';

export const SmartTradeCreateOrConnectWithoutOwnerInputSchema: z.ZodType<Prisma.SmartTradeCreateOrConnectWithoutOwnerInput> = z.object({
  where: z.lazy(() => SmartTradeWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => SmartTradeCreateWithoutOwnerInputSchema),z.lazy(() => SmartTradeUncheckedCreateWithoutOwnerInputSchema) ]),
}).strict() as z.ZodType<Prisma.SmartTradeCreateOrConnectWithoutOwnerInput>;

export default SmartTradeCreateOrConnectWithoutOwnerInputSchema;
