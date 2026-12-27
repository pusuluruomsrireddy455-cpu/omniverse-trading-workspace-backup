import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountCreateWithoutOrdersInputSchema } from './ExchangeAccountCreateWithoutOrdersInputSchema';
import { ExchangeAccountUncheckedCreateWithoutOrdersInputSchema } from './ExchangeAccountUncheckedCreateWithoutOrdersInputSchema';
import { ExchangeAccountCreateOrConnectWithoutOrdersInputSchema } from './ExchangeAccountCreateOrConnectWithoutOrdersInputSchema';
import { ExchangeAccountUpsertWithoutOrdersInputSchema } from './ExchangeAccountUpsertWithoutOrdersInputSchema';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';
import { ExchangeAccountUpdateToOneWithWhereWithoutOrdersInputSchema } from './ExchangeAccountUpdateToOneWithWhereWithoutOrdersInputSchema';
import { ExchangeAccountUpdateWithoutOrdersInputSchema } from './ExchangeAccountUpdateWithoutOrdersInputSchema';
import { ExchangeAccountUncheckedUpdateWithoutOrdersInputSchema } from './ExchangeAccountUncheckedUpdateWithoutOrdersInputSchema';

export const ExchangeAccountUpdateOneRequiredWithoutOrdersNestedInputSchema: z.ZodType<Prisma.ExchangeAccountUpdateOneRequiredWithoutOrdersNestedInput> = z.object({
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutOrdersInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutOrdersInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => ExchangeAccountCreateOrConnectWithoutOrdersInputSchema).optional(),
  upsert: z.lazy(() => ExchangeAccountUpsertWithoutOrdersInputSchema).optional(),
  connect: z.lazy(() => ExchangeAccountWhereUniqueInputSchema).optional(),
  update: z.union([ z.lazy(() => ExchangeAccountUpdateToOneWithWhereWithoutOrdersInputSchema),z.lazy(() => ExchangeAccountUpdateWithoutOrdersInputSchema),z.lazy(() => ExchangeAccountUncheckedUpdateWithoutOrdersInputSchema) ]).optional(),
}).strict() as z.ZodType<Prisma.ExchangeAccountUpdateOneRequiredWithoutOrdersNestedInput>;

export default ExchangeAccountUpdateOneRequiredWithoutOrdersNestedInputSchema;
