import * as z from 'zod';

import { diagramContentSchema } from '../schema/diagram-content';

export const CHAT_MESSAGES_MAX = 40;
export const CHAT_TEXT_MAX = 2000;
export const CHAT_BODY_MAX_BYTES = 512 * 1024;

export const chatRequestSchema = z.object({
  messages: z.array(z.unknown()).min(1).max(CHAT_MESSAGES_MAX),
  diagram: diagramContentSchema,
});
