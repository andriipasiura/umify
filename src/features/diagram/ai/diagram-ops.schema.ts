import * as z from 'zod';

import { UML_RELATIONS } from '../types';
import { GENERATED_LIMITS } from './generated-diagram.schema';

export const DIAGRAM_OPS_MAX = 40;

const label = z.string().trim().min(1).max(GENERATED_LIMITS.nameMax);
const handle = z.string().trim().min(1).max(64);

export const diagramOpSchema = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('addActor'),
    ref: handle.describe(
      'New short reference for this actor, e.g. "a1". Later ops can use it as an id.',
    ),
    label: label.describe('Actor role name, singular, Title Case.'),
  }),
  z.object({
    op: z.literal('addUseCase'),
    ref: handle.describe(
      'New short reference for this use case, e.g. "u1". Later ops can use it as an id.',
    ),
    label: label.describe('Use case name as a verb phrase, e.g. "Place Order".'),
  }),
  z.object({
    op: z.literal('rename'),
    id: handle.describe('Id of an existing element or a ref added earlier in this call.'),
    label,
  }),
  z.object({
    op: z.literal('remove'),
    id: handle.describe('Id of an existing element. Its relations are removed too.'),
  }),
  z.object({
    op: z.literal('addRelation'),
    type: z.enum(UML_RELATIONS),
    from: handle.describe(
      'Id or ref. association: the actor. include: base use case. extend: extending use case. generalization: child actor.',
    ),
    to: handle.describe(
      'Id or ref. association: the use case. include: included use case. extend: base use case. generalization: parent actor.',
    ),
  }),
  z.object({
    op: z.literal('removeRelation'),
    id: handle.describe('Id of an existing relation.'),
  }),
]);

export const editDiagramInputSchema = z.object({
  systemName: z
    .string()
    .trim()
    .max(GENERATED_LIMITS.nameMax)
    .optional()
    .describe(
      'System boundary name. Only used when building a diagram that has no actors or use cases yet.',
    ),
  ops: z.array(diagramOpSchema).min(1).max(DIAGRAM_OPS_MAX),
});

export type DiagramOp = z.infer<typeof diagramOpSchema>;
export type EditDiagramInput = z.infer<typeof editDiagramInputSchema>;

export const editDiagramOutputSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), summary: z.string() }),
  z.object({ ok: z.literal(false), errors: z.array(z.string()) }),
]);

export type EditDiagramOutput = z.infer<typeof editDiagramOutputSchema>;
