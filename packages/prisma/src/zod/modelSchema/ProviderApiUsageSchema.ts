import { z } from 'zod';

/////////////////////////////////////////
// PROVIDER API USAGE SCHEMA
/////////////////////////////////////////

export const ProviderApiUsageSchema = z.object({
  id: z.number().int(),
  providerId: z.string(),
  periodType: z.string(),
  periodKey: z.string(),
  requestCount: z.number().int(),
  cachedCount: z.number().int(),
  throttledCount: z.number().int(),
  errorCount: z.number().int(),
  quotaLimit: z.number().int().nullable(),
  updatedAt: z.coerce.date(),
})

export type ProviderApiUsage = z.infer<typeof ProviderApiUsageSchema>

export default ProviderApiUsageSchema;
