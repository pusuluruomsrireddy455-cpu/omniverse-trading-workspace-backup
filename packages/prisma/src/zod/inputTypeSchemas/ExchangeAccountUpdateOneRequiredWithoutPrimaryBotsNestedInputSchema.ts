import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountCreateWithoutPrimaryBotsInputSchema } from './ExchangeAccountCreateWithoutPrimaryBotsInputSchema';
import { ExchangeAccountUncheckedCreateWithoutPrimaryBotsInputSchema } from './ExchangeAccountUncheckedCreateWithoutPrimaryBotsInputSchema';
import { ExchangeAccountCreateOrConnectWithoutPrimaryBotsInputSchema } from './ExchangeAccountCreateOrConnectWithoutPrimaryBotsInputSchema';
import { ExchangeAccountUpsertWithoutPrimaryBotsInputSchema } from './ExchangeAccountUpsertWithoutPrimaryBotsInputSchema';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';
import { ExchangeAccountUpdateToOneWithWhereWithoutPrimaryBotsInputSchema } from './ExchangeAccountUpdateToOneWithWhereWithoutPrimaryBotsInputSchema';
import { ExchangeAccountUpdateWithoutPrimaryBotsInputSchema } from './ExchangeAccountUpdateWithoutPrimaryBotsInputSchema';
import { ExchangeAccountUncheckedUpdateWithoutPrimaryBotsInputSchema } from './ExchangeAccountUncheckedUpdateWithoutPrimaryBotsInputSchema';

export const ExchangeAccountUpdateOneRequiredWithoutPrimaryBotsNestedInputSchema: z.ZodType<Prisma.ExchangeAccountUpdateOneRequiredWithoutPrimaryBotsNestedInput> = z.object({
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutPrimaryBotsInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutPrimaryBotsInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => ExchangeAccountCreateOrConnectWithoutPrimaryBotsInputSchema).optional(),
  upsert: z.lazy(() => ExchangeAccountUpsertWithoutPrimaryBotsInputSchema).optional(),
  connect: z.lazy(() => ExchangeAccountWhereUniqueInputSchema).optional(),
  update: z.union([ z.lazy(() => ExchangeAccountUpdateToOneWithWhereWithoutPrimaryBotsInputSchema),z.lazy(() => ExchangeAccountUpdateWithoutPrimaryBotsInputSchema),z.lazy(() => ExchangeAccountUncheckedUpdateWithoutPrimaryBotsInputSchema) ]).optional(),
}).strict() as z.ZodType<Prisma.ExchangeAccountUpdateOneRequiredWithoutPrimaryBotsNestedInput>;

export default ExchangeAccountUpdateOneRequiredWithoutPrimaryBotsNestedInputSchema;
