import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';
import { SmartTradeUpdateWithoutBotInputSchema } from './SmartTradeUpdateWithoutBotInputSchema';
import { SmartTradeUncheckedUpdateWithoutBotInputSchema } from './SmartTradeUncheckedUpdateWithoutBotInputSchema';

export const SmartTradeUpdateWithWhereUniqueWithoutBotInputSchema: z.ZodType<Prisma.SmartTradeUpdateWithWhereUniqueWithoutBotInput> = z.object({
  where: z.lazy(() => SmartTradeWhereUniqueInputSchema),
  data: z.union([ z.lazy(() => SmartTradeUpdateWithoutBotInputSchema),z.lazy(() => SmartTradeUncheckedUpdateWithoutBotInputSchema) ]),
}).strict() as z.ZodType<Prisma.SmartTradeUpdateWithWhereUniqueWithoutBotInput>;

export default SmartTradeUpdateWithWhereUniqueWithoutBotInputSchema;
