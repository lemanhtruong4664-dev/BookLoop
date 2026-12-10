import { z } from 'zod';

export const registerInputSchema = z.object({
  email: z
    .string({
      required_error: 'Email is required',
      invalid_type_error: 'Email must be a string',
    })
    .trim()
    .toLowerCase()
    .email('Email must be a valid email address')
    .max(254, 'Email must be at most 254 characters'),
  password: z
    .string({
      required_error: 'Password is required',
      invalid_type_error: 'Password must be a string',
    })
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be at most 72 characters'),
  displayName: z
    .string({
      required_error: 'Display name is required',
      invalid_type_error: 'Display name must be a string',
    })
    .trim()
    .min(2, 'Display name must be between 2 and 50 characters')
    .max(50, 'Display name must be between 2 and 50 characters'),
});

export const loginInputSchema = z.object({
  email: z
    .string({
      required_error: 'Email is required',
      invalid_type_error: 'Email must be a string',
    })
    .trim()
    .toLowerCase()
    .email('Email must be a valid email address')
    .max(254, 'Email must be at most 254 characters'),
  password: z
    .string({
      required_error: 'Password is required',
      invalid_type_error: 'Password must be a string',
    })
    .min(1, 'Password is required')
    .max(72, 'Password must be at most 72 characters'),
});

export type RegisterInput = z.infer<typeof registerInputSchema>;
export type LoginInput = z.infer<typeof loginInputSchema>;
