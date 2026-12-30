import { z } from 'zod';

/////////////////////////////////////////
// DATA QUALITY EVENT SCHEMA
/////////////////////////////////////////

export const DataQualityEventSchema = z.object({
  id: z.number().int(),
  symbol: z.string(),
  provider: z.string(),
  eventType: z.string(),
  severity: z.string(),
  details: z.string(),
  detectedAt: z.coerce.date(),
})

export type DataQualityEvent = z.infer<typeof DataQualityEventSchema>

export default DataQualityEventSchema;
