import { z } from 'zod';

/////////////////////////////////////////
// PROVIDER HEALTH LOG SCHEMA
/////////////////////////////////////////

export const ProviderHealthLogSchema = z.object({
  id: z.number().int(),
  providerId: z.string(),
  status: z.string(),
  circuitState: z.string(),
  latencyMs: z.number().nullable(),
  consecutiveFailures: z.number().int(),
  errorClass: z.string().nullable(),
  message: z.string().nullable(),
  checkedAt: z.coerce.date(),
})

export type ProviderHealthLog = z.infer<typeof ProviderHealthLogSchema>

export default ProviderHealthLogSchema;
