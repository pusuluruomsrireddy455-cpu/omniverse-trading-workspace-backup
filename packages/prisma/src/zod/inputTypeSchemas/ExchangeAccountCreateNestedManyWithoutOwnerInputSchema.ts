import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountCreateWithoutOwnerInputSchema } from './ExchangeAccountCreateWithoutOwnerInputSchema';
import { ExchangeAccountUncheckedCreateWithoutOwnerInputSchema } from './ExchangeAccountUncheckedCreateWithoutOwnerInputSchema';
import { ExchangeAccountCreateOrConnectWithoutOwnerInputSchema } from './ExchangeAccountCreateOrConnectWithoutOwnerInputSchema';
import { ExchangeAccountCreateManyOwnerInputEnvelopeSchema } from './ExchangeAccountCreateManyOwnerInputEnvelopeSchema';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';

export const ExchangeAccountCreateNestedManyWithoutOwnerInputSchema: z.ZodType<Prisma.ExchangeAccountCreateNestedManyWithoutOwnerInput> = z.object({
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutOwnerInputSchema),z.lazy(() => ExchangeAccountCreateWithoutOwnerInputSchema).array(),z.lazy(() => ExchangeAccountUncheckedCreateWithoutOwnerInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutOwnerInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => ExchangeAccountCreateOrConnectWithoutOwnerInputSchema),z.lazy(() => ExchangeAccountCreateOrConnectWithoutOwnerInputSchema).array() ]).optional(),
  createMany: z.lazy(() => ExchangeAccountCreateManyOwnerInputEnvelopeSchema).optional(),
  connect: z.union([ z.lazy(() => ExchangeAccountWhereUniqueInputSchema),z.lazy(() => ExchangeAccountWhereUniqueInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.ExchangeAccountCreateNestedManyWithoutOwnerInput>;

export default ExchangeAccountCreateNestedManyWithoutOwnerInputSchema;
