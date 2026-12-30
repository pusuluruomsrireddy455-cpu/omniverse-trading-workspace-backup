import { z } from 'zod';

export const DataQualityEventScalarFieldEnumSchema = z.enum(['id','symbol','provider','eventType','severity','details','detectedAt']);

export default DataQualityEventScalarFieldEnumSchema;
