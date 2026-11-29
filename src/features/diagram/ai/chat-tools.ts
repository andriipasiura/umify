import { type InferUITools, tool, type UIDataTypes, type UIMessage } from 'ai';

import { editDiagramInputSchema, editDiagramOutputSchema } from './diagram-ops.schema';

export const EDIT_DIAGRAM_TOOL = 'editDiagram';

export const chatTools = {
  [EDIT_DIAGRAM_TOOL]: tool({
    description:
      'Apply a list of changes to the current diagram in one step. All operations are validated together; ' +
      'if any is invalid nothing changes and the errors are returned.',
    inputSchema: editDiagramInputSchema,
    outputSchema: editDiagramOutputSchema,
  }),
};

export type DiagramChatMessage = UIMessage<unknown, UIDataTypes, InferUITools<typeof chatTools>>;
