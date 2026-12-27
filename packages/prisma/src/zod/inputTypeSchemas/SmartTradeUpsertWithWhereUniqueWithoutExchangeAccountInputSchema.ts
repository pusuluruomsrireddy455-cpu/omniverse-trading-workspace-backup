import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';
import { SmartTradeUpdateWithoutExchangeAccountInputSchema } from './SmartTradeUpdateWithoutExchangeAccountInputSchema';
import { SmartTradeUncheckedUpdateWithoutExchangeAccountInputSchema } from './SmartTradeUncheckedUpdateWithoutExchangeAccountInputSchema';
import { SmartTradeCreateWithoutExchangeAccountInputSchema } from './SmartTradeCreateWithoutExchangeAccountInputSchema';
import { SmartTradeUncheckedCreateWithoutExchangeAccountInputSchema } from './SmartTradeUncheckedCreateWithoutExchangeAccountInputSchema';

export const SmartTradeUpsertWithWhereUniqueWithoutExchangeAccountInputSchema: z.ZodType<Prisma.SmartTradeUpsertWithWhereUniqueWithoutExchangeAccountInput> = z.object({
  where: z.lazy(() => SmartTradeWhereUniqueInputSchema),
  update: z.union([ z.lazy(() => SmartTradeUpdateWithoutExchangeAccountInputSchema),z.lazy(() => SmartTradeUncheckedUpdateWithoutExchangeAccountInputSchema) ]),
  create: z.union([ z.lazy(() => SmartTradeCreateWithoutExchangeAccountInputSchema),z.lazy(() => SmartTradeUncheckedCreateWithoutExchangeAccountInputSchema) ]),
}).strict() as z.ZodType<Prisma.SmartTradeUpsertWithWhereUniqueWithoutExchangeAccountInput>;

export default SmartTradeUpsertWithWhereUniqueWithoutExchangeAccountInputSchema;
