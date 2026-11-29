import { describe, expect, test } from 'vitest';

import { type DiagramContent, EMPTY_DIAGRAM_CONTENT } from '../schema/diagram-content';
import { applyDiagramOps } from './apply-diagram-ops';
import { type DiagramOp } from './diagram-ops.schema';
import { NODE_SIZE } from './layout-diagram';

const base: DiagramContent = {
  version: 1,
  nodes: [
    {
      id: 'b',
      type: 'boundary',
      position: { x: 0, y: 0 },
      width: 240,
      height: 160,
      data: { kind: 'boundary', label: 'Shop' },
    },
    {
      id: 'c',
      type: 'actor',
      position: { x: -168, y: 20 },
      data: { kind: 'actor', label: 'Customer' },
    },
    {
      id: 'u1',
      type: 'usecase',
      position: { x: 48, y: 48 },
      data: { kind: 'usecase', label: 'Browse' },
    },
    {
      id: 'u2',
      type: 'usecase',
      position: { x: 48, y: 128 },
      data: { kind: 'usecase', label: 'Checkout' },
    },
  ],
  edges: [
    {
      id: 'e1',
      source: 'c',
      target: 'u1',
      sourceHandle: 'right',
      targetHandle: 'left',
      type: 'uml',
      data: { relation: 'association' },
    },
  ],
};

const run = (ops: DiagramOp[], content = base, systemName?: string) =>
  applyDiagramOps(content, { ops, systemName });

const ok = (result: ReturnType<typeof run>) => {
  if (!result.ok) throw new Error(result.errors.join('\n'));
  return result;
};

const byLabel = (content: DiagramContent, label: string) =>
  content.nodes.find((n) => n.data.label === label)!;

describe('applyDiagramOps', () => {
  test('adds elements and relations using refs from the same call', () => {
    const result = ok(
      run([
        { op: 'addActor', ref: 'a1', label: 'Admin' },
        { op: 'addUseCase', ref: 'x', label: 'Manage Users' },
        { op: 'addRelation', type: 'association', from: 'x', to: 'a1' },
        { op: 'addRelation', type: 'generalization', from: 'a1', to: 'c' },
      ]),
    );
    const admin = byLabel(result.content, 'Admin');
    const manage = byLabel(result.content, 'Manage Users');
    expect(result.content.edges).toContainEqual(
      expect.objectContaining({
        source: admin.id,
        target: manage.id,
        data: { relation: 'association' },
      }),
    );
    expect(result.summary).toBe('Added 1 actor, 1 use case, 2 relations.');
  });

  test('keeps existing positions and ids untouched', () => {
    const result = ok(run([{ op: 'addUseCase', ref: 'n', label: 'Pay' }]));
    for (const node of base.nodes.filter((n) => n.type !== 'boundary')) {
      expect(result.content.nodes.find((n) => n.id === node.id)?.position).toEqual(node.position);
    }
  });

  test('stacks new use cases below the lowest one and grows the boundary', () => {
    const result = ok(
      run([
        { op: 'addUseCase', ref: 'p', label: 'Pay' },
        { op: 'addUseCase', ref: 'r', label: 'Refund' },
      ]),
    );
    const pay = byLabel(result.content, 'Pay');
    const refund = byLabel(result.content, 'Refund');
    expect(pay.position).toEqual({ x: 48, y: 128 + NODE_SIZE.usecase.height + 24 });
    expect(refund.position.y).toBeGreaterThan(pay.position.y);
    const boundary = result.content.nodes.find((n) => n.type === 'boundary')!;
    expect(boundary.position.y + boundary.height!).toBeGreaterThanOrEqual(
      refund.position.y + NODE_SIZE.usecase.height,
    );
  });

  test('places a new actor in the actor column on its use case side', () => {
    const result = ok(
      run([
        { op: 'addActor', ref: 'a', label: 'Guest' },
        { op: 'addRelation', type: 'association', from: 'a', to: 'u1' },
      ]),
    );
    const guest = byLabel(result.content, 'Guest');
    expect(guest.position.x).toBe(-168);
    expect(guest.position.y).toBe(20 + NODE_SIZE.actor.height + 32);
  });

  test('renames and removes, dropping relations of removed elements', () => {
    const result = ok(
      run([
        { op: 'rename', id: 'u2', label: 'Place Order' },
        { op: 'remove', id: 'u1' },
      ]),
    );
    expect(byLabel(result.content, 'Place Order').id).toBe('u2');
    expect(result.content.nodes.some((n) => n.id === 'u1')).toBe(false);
    expect(result.content.edges).toHaveLength(0);
    expect(result.summary).toBe('Renamed 1 element. Removed 1 element.');
  });

  test('removes a relation by id', () => {
    const result = ok(run([{ op: 'removeRelation', id: 'e1' }]));
    expect(result.content.edges).toHaveLength(0);
    expect(result.summary).toBe('Removed 1 relation.');
  });

  test('rejects the whole call when any op is invalid', () => {
    const result = run([
      { op: 'addUseCase', ref: 'p', label: 'Pay' },
      { op: 'addRelation', type: 'include', from: 'c', to: 'p' },
      { op: 'addRelation', type: 'association', from: 'c', to: 'u1' },
      { op: 'addActor', ref: 'z', label: 'customer' },
      { op: 'remove', id: 'nope' },
    ]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual([
      expect.stringContaining('include is only allowed between use cases'),
      expect.stringContaining('already exists'),
      expect.stringContaining('"customer" already exists (id c)'),
      expect.stringContaining('no element with id "nope"'),
    ]);
  });

  test('rejects include cycles', () => {
    const result = run([
      { op: 'addRelation', type: 'include', from: 'u1', to: 'u2' },
      { op: 'addRelation', type: 'include', from: 'u2', to: 'u1' },
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toContain('Cycle of include');
  });

  test('builds a laid-out diagram with a boundary on an empty canvas', () => {
    const result = ok(
      run(
        [
          { op: 'addActor', ref: 'm', label: 'Member' },
          { op: 'addUseCase', ref: 'b', label: 'Borrow Book' },
          { op: 'addUseCase', ref: 'r', label: 'Return Book' },
          { op: 'addRelation', type: 'association', from: 'm', to: 'b' },
          { op: 'addRelation', type: 'association', from: 'm', to: 'r' },
        ],
        EMPTY_DIAGRAM_CONTENT,
        'Library',
      ),
    );
    const boundary = result.content.nodes.find((n) => n.type === 'boundary')!;
    expect(boundary.data.label).toBe('Library');
    const member = byLabel(result.content, 'Member');
    const borrow = byLabel(result.content, 'Borrow Book');
    expect(member.position.x).toBeLessThan(boundary.position.x);
    expect(borrow.position.x).toBeGreaterThan(boundary.position.x);
    expect(result.content.edges).toHaveLength(2);
  });
});
