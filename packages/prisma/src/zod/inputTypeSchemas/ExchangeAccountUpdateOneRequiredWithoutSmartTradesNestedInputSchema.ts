import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountCreateWithoutSmartTradesInputSchema } from './ExchangeAccountCreateWithoutSmartTradesInputSchema';
import { ExchangeAccountUncheckedCreateWithoutSmartTradesInputSchema } from './ExchangeAccountUncheckedCreateWithoutSmartTradesInputSchema';
import { ExchangeAccountCreateOrConnectWithoutSmartTradesInputSchema } from './ExchangeAccountCreateOrConnectWithoutSmartTradesInputSchema';
import { ExchangeAccountUpsertWithoutSmartTradesInputSchema } from './ExchangeAccountUpsertWithoutSmartTradesInputSchema';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';
import { ExchangeAccountUpdateToOneWithWhereWithoutSmartTradesInputSchema } from './ExchangeAccountUpdateToOneWithWhereWithoutSmartTradesInputSchema';
import { ExchangeAccountUpdateWithoutSmartTradesInputSchema } from './ExchangeAccountUpdateWithoutSmartTradesInputSchema';
import { ExchangeAccountUncheckedUpdateWithoutSmartTradesInputSchema } from './ExchangeAccountUncheckedUpdateWithoutSmartTradesInputSchema';

export const ExchangeAccountUpdateOneRequiredWithoutSmartTradesNestedInputSchema: z.ZodType<Prisma.ExchangeAccountUpdateOneRequiredWithoutSmartTradesNestedInput> = z.object({
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutSmartTradesInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutSmartTradesInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => ExchangeAccountCreateOrConnectWithoutSmartTradesInputSchema).optional(),
  upsert: z.lazy(() => ExchangeAccountUpsertWithoutSmartTradesInputSchema).optional(),
  connect: z.lazy(() => ExchangeAccountWhereUniqueInputSchema).optional(),
  update: z.union([ z.lazy(() => ExchangeAccountUpdateToOneWithWhereWithoutSmartTradesInputSchema),z.lazy(() => ExchangeAccountUpdateWithoutSmartTradesInputSchema),z.lazy(() => ExchangeAccountUncheckedUpdateWithoutSmartTradesInputSchema) ]).optional(),
}).strict() as z.ZodType<Prisma.ExchangeAccountUpdateOneRequiredWithoutSmartTradesNestedInput>;

export default ExchangeAccountUpdateOneRequiredWithoutSmartTradesNestedInputSchema;
