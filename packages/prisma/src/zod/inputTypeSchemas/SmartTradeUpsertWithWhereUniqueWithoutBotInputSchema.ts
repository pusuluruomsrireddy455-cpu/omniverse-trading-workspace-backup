import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';
import { SmartTradeUpdateWithoutBotInputSchema } from './SmartTradeUpdateWithoutBotInputSchema';
import { SmartTradeUncheckedUpdateWithoutBotInputSchema } from './SmartTradeUncheckedUpdateWithoutBotInputSchema';
import { SmartTradeCreateWithoutBotInputSchema } from './SmartTradeCreateWithoutBotInputSchema';
import { SmartTradeUncheckedCreateWithoutBotInputSchema } from './SmartTradeUncheckedCreateWithoutBotInputSchema';

export const SmartTradeUpsertWithWhereUniqueWithoutBotInputSchema: z.ZodType<Prisma.SmartTradeUpsertWithWhereUniqueWithoutBotInput> = z.object({
  where: z.lazy(() => SmartTradeWhereUniqueInputSchema),
  update: z.union([ z.lazy(() => SmartTradeUpdateWithoutBotInputSchema),z.lazy(() => SmartTradeUncheckedUpdateWithoutBotInputSchema) ]),
  create: z.union([ z.lazy(() => SmartTradeCreateWithoutBotInputSchema),z.lazy(() => SmartTradeUncheckedCreateWithoutBotInputSchema) ]),
}).strict() as z.ZodType<Prisma.SmartTradeUpsertWithWhereUniqueWithoutBotInput>;

export default SmartTradeUpsertWithWhereUniqueWithoutBotInputSchema;
