import { z } from 'zod';
export const caseInput = z.object({title:z.string().trim().min(1),fact:z.string().trim().min(1),severity:z.enum(['S1','S2','S3','S4']),track:z.enum(['LIGHTWEIGHT','FULL_8D'])});
