import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';
import { SmartTradeCreateWithoutBotInputSchema } from './SmartTradeCreateWithoutBotInputSchema';
import { SmartTradeUncheckedCreateWithoutBotInputSchema } from './SmartTradeUncheckedCreateWithoutBotInputSchema';

export const SmartTradeCreateOrConnectWithoutBotInputSchema: z.ZodType<Prisma.SmartTradeCreateOrConnectWithoutBotInput> = z.object({
  where: z.lazy(() => SmartTradeWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => SmartTradeCreateWithoutBotInputSchema),z.lazy(() => SmartTradeUncheckedCreateWithoutBotInputSchema) ]),
}).strict() as z.ZodType<Prisma.SmartTradeCreateOrConnectWithoutBotInput>;

export default SmartTradeCreateOrConnectWithoutBotInputSchema;
