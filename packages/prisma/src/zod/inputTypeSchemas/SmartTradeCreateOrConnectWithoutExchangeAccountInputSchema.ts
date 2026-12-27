import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';
import { SmartTradeCreateWithoutExchangeAccountInputSchema } from './SmartTradeCreateWithoutExchangeAccountInputSchema';
import { SmartTradeUncheckedCreateWithoutExchangeAccountInputSchema } from './SmartTradeUncheckedCreateWithoutExchangeAccountInputSchema';

export const SmartTradeCreateOrConnectWithoutExchangeAccountInputSchema: z.ZodType<Prisma.SmartTradeCreateOrConnectWithoutExchangeAccountInput> = z.object({
  where: z.lazy(() => SmartTradeWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => SmartTradeCreateWithoutExchangeAccountInputSchema),z.lazy(() => SmartTradeUncheckedCreateWithoutExchangeAccountInputSchema) ]),
}).strict() as z.ZodType<Prisma.SmartTradeCreateOrConnectWithoutExchangeAccountInput>;

export default SmartTradeCreateOrConnectWithoutExchangeAccountInputSchema;
