import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { UserUpdateWithoutSmartTradesInputSchema } from './UserUpdateWithoutSmartTradesInputSchema';
import { UserUncheckedUpdateWithoutSmartTradesInputSchema } from './UserUncheckedUpdateWithoutSmartTradesInputSchema';
import { UserCreateWithoutSmartTradesInputSchema } from './UserCreateWithoutSmartTradesInputSchema';
import { UserUncheckedCreateWithoutSmartTradesInputSchema } from './UserUncheckedCreateWithoutSmartTradesInputSchema';
import { UserWhereInputSchema } from './UserWhereInputSchema';

export const UserUpsertWithoutSmartTradesInputSchema: z.ZodType<Prisma.UserUpsertWithoutSmartTradesInput> = z.object({
  update: z.union([ z.lazy(() => UserUpdateWithoutSmartTradesInputSchema),z.lazy(() => UserUncheckedUpdateWithoutSmartTradesInputSchema) ]),
  create: z.union([ z.lazy(() => UserCreateWithoutSmartTradesInputSchema),z.lazy(() => UserUncheckedCreateWithoutSmartTradesInputSchema) ]),
  where: z.lazy(() => UserWhereInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserUpsertWithoutSmartTradesInput>;

export default UserUpsertWithoutSmartTradesInputSchema;
