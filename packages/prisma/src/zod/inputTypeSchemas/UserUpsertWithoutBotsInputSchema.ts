import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { UserUpdateWithoutBotsInputSchema } from './UserUpdateWithoutBotsInputSchema';
import { UserUncheckedUpdateWithoutBotsInputSchema } from './UserUncheckedUpdateWithoutBotsInputSchema';
import { UserCreateWithoutBotsInputSchema } from './UserCreateWithoutBotsInputSchema';
import { UserUncheckedCreateWithoutBotsInputSchema } from './UserUncheckedCreateWithoutBotsInputSchema';
import { UserWhereInputSchema } from './UserWhereInputSchema';

export const UserUpsertWithoutBotsInputSchema: z.ZodType<Prisma.UserUpsertWithoutBotsInput> = z.object({
  update: z.union([ z.lazy(() => UserUpdateWithoutBotsInputSchema),z.lazy(() => UserUncheckedUpdateWithoutBotsInputSchema) ]),
  create: z.union([ z.lazy(() => UserCreateWithoutBotsInputSchema),z.lazy(() => UserUncheckedCreateWithoutBotsInputSchema) ]),
  where: z.lazy(() => UserWhereInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserUpsertWithoutBotsInput>;

export default UserUpsertWithoutBotsInputSchema;
