import { z } from 'zod';

export const ExchangeAccountScalarFieldEnumSchema = z.enum(['id','name','label','exchangeCode','apiKey','secretKey','password','isDemoAccount','isPaperAccount','ownerId','createdAt','updatedAt','expired']);

export default ExchangeAccountScalarFieldEnumSchema;
