import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { UserWhereUniqueInputSchema } from './UserWhereUniqueInputSchema';
import { UserCreateWithoutSmartTradesInputSchema } from './UserCreateWithoutSmartTradesInputSchema';
import { UserUncheckedCreateWithoutSmartTradesInputSchema } from './UserUncheckedCreateWithoutSmartTradesInputSchema';

export const UserCreateOrConnectWithoutSmartTradesInputSchema: z.ZodType<Prisma.UserCreateOrConnectWithoutSmartTradesInput> = z.object({
  where: z.lazy(() => UserWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => UserCreateWithoutSmartTradesInputSchema),z.lazy(() => UserUncheckedCreateWithoutSmartTradesInputSchema) ]),
}).strict() as z.ZodType<Prisma.UserCreateOrConnectWithoutSmartTradesInput>;

export default UserCreateOrConnectWithoutSmartTradesInputSchema;
