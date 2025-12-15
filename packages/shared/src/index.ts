import { z } from "zod";

export const ConfigSchema = z.object({
  vaultPath: z.string().min(1)
});
export type Config = z.infer<typeof ConfigSchema>;

export const PostConfigBodySchema = ConfigSchema;
export type PostConfigBody = z.infer<typeof PostConfigBodySchema>;

export const PostIndexResponseSchema = z.object({
  indexedFiles: z.number().int().nonnegative(),
  indexedChunks: z.number().int().nonnegative(),
  skippedFiles: z.number().int().nonnegative(),
  durationMs: z.number().int().nonnegative()
});
export type PostIndexResponse = z.infer<typeof PostIndexResponseSchema>;

export const PostSearchBodySchema = z.object({
  query: z.string().min(1),
  topK: z.number().int().min(1).max(50).optional()
});
export type PostSearchBody = z.infer<typeof PostSearchBodySchema>;

export const SourceSchema = z.object({
  filePath: z.string(),
  heading: z.string(),
  anchor: z.string(),
  score: z.number(),
  snippet: z.string()
});
export type Source = z.infer<typeof SourceSchema>;

export const PostSearchResponseSchema = z.object({
  results: z.array(SourceSchema)
});
export type PostSearchResponse = z.infer<typeof PostSearchResponseSchema>;

export const PostChatBodySchema = z.object({
  question: z.string().min(1),
  topK: z.number().int().min(1).max(50).optional()
});
export type PostChatBody = z.infer<typeof PostChatBodySchema>;

export const PostChatResponseSchema = z.object({
  answer: z.string(),
  sources: z.array(SourceSchema)
});
export type PostChatResponse = z.infer<typeof PostChatResponseSchema>;

