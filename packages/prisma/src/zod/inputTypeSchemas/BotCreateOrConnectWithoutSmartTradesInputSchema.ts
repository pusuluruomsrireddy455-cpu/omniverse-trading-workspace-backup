import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotWhereUniqueInputSchema } from './BotWhereUniqueInputSchema';
import { BotCreateWithoutSmartTradesInputSchema } from './BotCreateWithoutSmartTradesInputSchema';
import { BotUncheckedCreateWithoutSmartTradesInputSchema } from './BotUncheckedCreateWithoutSmartTradesInputSchema';

export const BotCreateOrConnectWithoutSmartTradesInputSchema: z.ZodType<Prisma.BotCreateOrConnectWithoutSmartTradesInput> = z.object({
  where: z.lazy(() => BotWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => BotCreateWithoutSmartTradesInputSchema),z.lazy(() => BotUncheckedCreateWithoutSmartTradesInputSchema) ]),
}).strict() as z.ZodType<Prisma.BotCreateOrConnectWithoutSmartTradesInput>;

export default BotCreateOrConnectWithoutSmartTradesInputSchema;
