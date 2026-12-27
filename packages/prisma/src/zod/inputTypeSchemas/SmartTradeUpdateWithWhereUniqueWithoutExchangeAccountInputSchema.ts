import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';
import { SmartTradeUpdateWithoutExchangeAccountInputSchema } from './SmartTradeUpdateWithoutExchangeAccountInputSchema';
import { SmartTradeUncheckedUpdateWithoutExchangeAccountInputSchema } from './SmartTradeUncheckedUpdateWithoutExchangeAccountInputSchema';

export const SmartTradeUpdateWithWhereUniqueWithoutExchangeAccountInputSchema: z.ZodType<Prisma.SmartTradeUpdateWithWhereUniqueWithoutExchangeAccountInput> = z.object({
  where: z.lazy(() => SmartTradeWhereUniqueInputSchema),
  data: z.union([ z.lazy(() => SmartTradeUpdateWithoutExchangeAccountInputSchema),z.lazy(() => SmartTradeUncheckedUpdateWithoutExchangeAccountInputSchema) ]),
}).strict() as z.ZodType<Prisma.SmartTradeUpdateWithWhereUniqueWithoutExchangeAccountInput>;

export default SmartTradeUpdateWithWhereUniqueWithoutExchangeAccountInputSchema;
