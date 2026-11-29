import { createId } from '@/lib/utils';

import { resolveRelation } from '../lib/uml-rules';
import { type DiagramContent, diagramContentSchema } from '../schema/diagram-content';
import {
  KIND_ACTOR,
  KIND_BOUNDARY,
  KIND_USECASE,
  RELATION_ASSOCIATION,
  RELATION_EXTEND,
  RELATION_GENERALIZATION,
  RELATION_INCLUDE,
  UML_EDGE_TYPE,
  type UmlNode,
  type UmlRelation,
} from '../types';
import { type EditDiagramInput } from './diagram-ops.schema';
import { generatedToDiagramContent, pickHandles } from './generated-to-content';
import { NODE_SIZE } from './layout-diagram';
import { findCycle } from './validate-generated-diagram';

type ContentNode = DiagramContent['nodes'][number];
type ContentEdge = DiagramContent['edges'][number];
type Rect = { x: number; y: number; width: number; height: number };
type ElementKind = typeof KIND_ACTOR | typeof KIND_USECASE;

const USE_CASE_GAP_Y = 24;
const ACTOR_GAP_Y = 32;
const ACTOR_COLUMN_GAP = 80;
const BOUNDARY_PADDING = { x: 40, top: 48, bottom: 40 };

const RELATION_RULE: Record<UmlRelation, string> = {
  [RELATION_ASSOCIATION]: 'association connects an actor and a use case.',
  [RELATION_INCLUDE]: 'include is only allowed between use cases.',
  [RELATION_EXTEND]: 'extend is only allowed between use cases.',
  [RELATION_GENERALIZATION]: 'generalization is only allowed between two actors.',
};

export type ApplyDiagramOpsResult =
  | { ok: true; content: DiagramContent; summary: string }
  | { ok: false; errors: string[] };

const normalize = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();

const isElement = (n: ContentNode): n is ContentNode & { type: ElementKind } =>
  n.type === KIND_ACTOR || n.type === KIND_USECASE;

const rectOf = (n: ContentNode): Rect => {
  const fallback = isElement(n) ? NODE_SIZE[n.type] : { width: 0, height: 0 };
  return {
    x: n.position.x,
    y: n.position.y,
    width: n.width ?? fallback.width,
    height: n.height ?? fallback.height,
  };
};

const centerOf = (r: Rect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });

const bottomOf = (r: Rect) => r.y + r.height;

const lowest = (rects: Rect[]) =>
  rects.reduce<Rect | null>((acc, r) => (!acc || bottomOf(r) > bottomOf(acc) ? r : acc), null);

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

type Counts = {
  actors: number;
  useCases: number;
  relations: number;
  renamed: number;
  removed: number;
  removedRelations: number;
};

const summarize = (c: Counts): string => {
  const added = [
    c.actors && plural(c.actors, 'actor', 'actors'),
    c.useCases && plural(c.useCases, 'use case', 'use cases'),
    c.relations && plural(c.relations, 'relation', 'relations'),
  ].filter(Boolean);
  const parts = [
    added.length > 0 && `Added ${added.join(', ')}`,
    c.renamed && `Renamed ${plural(c.renamed, 'element', 'elements')}`,
    c.removed && `Removed ${plural(c.removed, 'element', 'elements')}`,
    c.removedRelations && `Removed ${plural(c.removedRelations, 'relation', 'relations')}`,
  ].filter(Boolean);
  return parts.length > 0 ? `${parts.join('. ')}.` : 'No changes.';
};

const buildFromEmpty = (
  nodes: ContentNode[],
  edges: ContentEdge[],
  systemName: string | undefined,
): DiagramContent => {
  const elements = nodes.filter(isElement);
  const others = nodes.filter((n) => !isElement(n));
  const boundary = others.find((n) => n.type === KIND_BOUNDARY);
  const labelById = new Map(elements.map((n) => [n.id, n.data.label]));
  const namesOf = (kind: ElementKind) =>
    elements.filter((n) => n.type === kind).map((n) => n.data.label);

  const generated = generatedToDiagramContent({
    systemName: systemName || boundary?.data.label || '',
    actors: namesOf(KIND_ACTOR),
    useCases: namesOf(KIND_USECASE),
    relations: edges.map((e) => ({
      type: e.data.relation,
      from: labelById.get(e.source)!,
      to: labelById.get(e.target)!,
    })),
  });

  const generatedBoundary = generated.nodes.find((n) => n.type === KIND_BOUNDARY)!;
  const dx = boundary ? boundary.position.x - generatedBoundary.position.x : 0;
  const dy = boundary ? boundary.position.y - generatedBoundary.position.y : 0;
  const shifted = generated.nodes.map((n) => ({
    ...n,
    position: { x: n.position.x + dx, y: n.position.y + dy },
  }));

  return {
    version: 1,
    nodes: [...others.filter((n) => n !== boundary), ...shifted],
    edges: generated.edges,
  };
};

const placeIncrementally = (
  nodes: ContentNode[],
  edges: ContentEdge[],
  addedNodes: Set<string>,
  addedEdges: Set<string>,
): DiagramContent => {
  const fixed = nodes.filter((n) => !addedNodes.has(n.id));
  const boundaryIndex = nodes.findIndex((n) => n.type === KIND_BOUNDARY && !addedNodes.has(n.id));
  let box = boundaryIndex >= 0 ? rectOf(nodes[boundaryIndex]) : null;
  const fixedUseCases = fixed.filter((n) => n.type === KIND_USECASE).map(rectOf);
  const fixedActors = fixed.filter((n) => n.type === KIND_ACTOR).map(rectOf);
  const ucSize = NODE_SIZE[KIND_USECASE];
  const actorSize = NODE_SIZE[KIND_ACTOR];

  const lowestUseCase = lowest(fixedUseCases);
  let ucX: number;
  let ucY: number;
  if (lowestUseCase) {
    ucX = lowestUseCase.x;
    ucY = bottomOf(lowestUseCase) + USE_CASE_GAP_Y;
  } else if (box) {
    ucX = box.x + (box.width - ucSize.width) / 2;
    ucY = box.y + BOUNDARY_PADDING.top;
  } else {
    ucX = fixedActors.length
      ? Math.max(...fixedActors.map((r) => r.x + r.width)) + ACTOR_COLUMN_GAP * 2
      : 0;
    ucY = fixedActors.length ? Math.min(...fixedActors.map((r) => r.y)) : 0;
  }

  const placed = nodes.map((n) => {
    if (!addedNodes.has(n.id) || n.type !== KIND_USECASE) return n;
    const position = { x: ucX, y: ucY };
    ucY += ucSize.height + USE_CASE_GAP_Y;
    return { ...n, position };
  });

  if (box) {
    for (const n of placed) {
      if (!addedNodes.has(n.id) || n.type !== KIND_USECASE) continue;
      const r = rectOf(n);
      const left = Math.min(box.x, r.x - BOUNDARY_PADDING.x);
      const top = Math.min(box.y, r.y - BOUNDARY_PADDING.top);
      const right = Math.max(box.x + box.width, r.x + r.width + BOUNDARY_PADDING.x);
      const bottom = Math.max(bottomOf(box), bottomOf(r) + BOUNDARY_PADDING.bottom);
      box = { x: left, y: top, width: right - left, height: bottom - top };
    }
    placed[boundaryIndex] = {
      ...placed[boundaryIndex],
      position: { x: box.x, y: box.y },
      width: box.width,
      height: box.height,
    };
  }

  const useCaseRects = placed.filter((n) => n.type === KIND_USECASE).map(rectOf);
  const midX = box
    ? box.x + box.width / 2
    : useCaseRects.length
      ? useCaseRects.reduce((sum, r) => sum + centerOf(r).x, 0) / useCaseRects.length
      : 0;
  const minUseCaseX = useCaseRects.length ? Math.min(...useCaseRects.map((r) => r.x)) : midX;
  const maxUseCaseX = useCaseRects.length
    ? Math.max(...useCaseRects.map((r) => r.x + r.width))
    : midX;
  const topY = box ? box.y : useCaseRects.length ? Math.min(...useCaseRects.map((r) => r.y)) : 0;

  const columns = (['left', 'right'] as const).map((side) => {
    const existing = fixedActors.filter((r) =>
      side === 'left' ? centerOf(r).x <= midX : centerOf(r).x > midX,
    );
    const defaultX =
      side === 'left'
        ? (box ? box.x : minUseCaseX) - ACTOR_COLUMN_GAP - actorSize.width
        : (box ? box.x + box.width : maxUseCaseX) + ACTOR_COLUMN_GAP;
    const last = lowest(existing);
    return {
      x: existing.length ? existing[0].x : defaultX,
      nextY: last ? bottomOf(last) + ACTOR_GAP_Y : topY,
    };
  });

  const byId = new Map(placed.map((n) => [n.id, n]));
  const sideFor = (actorId: string) => {
    const edge = edges.find(
      (e) =>
        e.data.relation === RELATION_ASSOCIATION && (e.source === actorId || e.target === actorId),
    );
    const other = edge && byId.get(edge.source === actorId ? edge.target : edge.source);
    return other && centerOf(rectOf(other)).x > midX ? 1 : 0;
  };

  const withActors = placed.map((n) => {
    if (!addedNodes.has(n.id) || n.type !== KIND_ACTOR) return n;
    const column = columns[sideFor(n.id)];
    const position = { x: column.x, y: column.nextY };
    column.nextY += actorSize.height + ACTOR_GAP_Y;
    return { ...n, position };
  });

  const finalById = new Map(withActors.map((n) => [n.id, n]));
  const withHandles = edges.map((e) => {
    if (!addedEdges.has(e.id) && !addedNodes.has(e.source) && !addedNodes.has(e.target)) return e;
    const [sourceHandle, targetHandle] = pickHandles(
      centerOf(rectOf(finalById.get(e.source)!)),
      centerOf(rectOf(finalById.get(e.target)!)),
    );
    return { ...e, sourceHandle, targetHandle };
  });

  return { version: 1, nodes: withActors, edges: withHandles };
};

export const applyDiagramOps = (
  content: DiagramContent,
  input: EditDiagramInput,
): ApplyDiagramOpsResult => {
  const errors: string[] = [];
  let nodes: ContentNode[] = content.nodes.map((n) => ({ ...n, data: { ...n.data } }));
  let edges: ContentEdge[] = [...content.edges];
  const wasEmpty = !content.nodes.some(isElement);
  const refs = new Map<string, string>();
  const addedNodes = new Set<string>();
  const addedEdges = new Set<string>();
  const counts: Counts = {
    actors: 0,
    useCases: 0,
    relations: 0,
    renamed: 0,
    removed: 0,
    removedRelations: 0,
  };

  const findNode = (key: string) => {
    const id = refs.get(key) ?? key;
    return nodes.find((n) => n.id === id);
  };
  const labelOwner = (label: string, exceptId?: string) =>
    nodes.find(
      (n) => isElement(n) && n.id !== exceptId && normalize(n.data.label) === normalize(label),
    );
  const describeNode = (n: ContentNode) => `${n.type} "${n.data.label}"`;

  input.ops.forEach((op, index) => {
    const at = `Op ${index + 1} (${op.op})`;
    switch (op.op) {
      case 'addActor':
      case 'addUseCase': {
        if (refs.has(op.ref) || nodes.some((n) => n.id === op.ref)) {
          errors.push(`${at}: ref "${op.ref}" is already used.`);
          return;
        }
        const owner = labelOwner(op.label);
        if (owner) {
          errors.push(`${at}: "${op.label}" already exists (id ${owner.id}).`);
          return;
        }
        const kind = op.op === 'addActor' ? KIND_ACTOR : KIND_USECASE;
        const id = createId();
        refs.set(op.ref, id);
        addedNodes.add(id);
        nodes.push({ id, type: kind, position: { x: 0, y: 0 }, data: { kind, label: op.label } });
        counts[kind === KIND_ACTOR ? 'actors' : 'useCases']++;
        return;
      }
      case 'rename': {
        const node = findNode(op.id);
        if (!node) {
          errors.push(`${at}: no element with id "${op.id}".`);
          return;
        }
        const owner = isElement(node) && labelOwner(op.label, node.id);
        if (owner) {
          errors.push(`${at}: "${op.label}" already exists (id ${owner.id}).`);
          return;
        }
        node.data.label = op.label;
        if (!addedNodes.has(node.id)) counts.renamed++;
        return;
      }
      case 'remove': {
        const node = findNode(op.id);
        if (!node) {
          errors.push(`${at}: no element with id "${op.id}".`);
          return;
        }
        nodes = nodes.filter((n) => n.id !== node.id);
        edges = edges.filter((e) => {
          const keep = e.source !== node.id && e.target !== node.id;
          if (!keep && addedEdges.delete(e.id)) counts.relations--;
          return keep;
        });
        for (const [ref, id] of refs) if (id === node.id) refs.delete(ref);
        if (addedNodes.delete(node.id)) counts[node.type === KIND_ACTOR ? 'actors' : 'useCases']--;
        else counts.removed++;
        return;
      }
      case 'addRelation': {
        const from = findNode(op.from);
        const to = findNode(op.to);
        if (!from) errors.push(`${at}: no element with id "${op.from}".`);
        if (!to) errors.push(`${at}: no element with id "${op.to}".`);
        if (!from || !to) return;
        if (from.id === to.id) {
          errors.push(`${at}: an element cannot be related to itself.`);
          return;
        }
        const resolved = resolveRelation(
          { source: from.id, target: to.id, sourceHandle: null, targetHandle: null },
          nodes as UmlNode[],
          op.type,
        );
        if (resolved !== op.type) {
          errors.push(
            `${at}: ${op.type} cannot connect ${describeNode(from)} to ${describeNode(to)}; ${RELATION_RULE[op.type]}`,
          );
          return;
        }
        const [source, target] =
          op.type === RELATION_ASSOCIATION && from.type === KIND_USECASE ? [to, from] : [from, to];
        const duplicate = edges.some(
          (e) => e.data.relation === op.type && e.source === source.id && e.target === target.id,
        );
        if (duplicate) {
          errors.push(
            `${at}: ${describeNode(source)} → ${describeNode(target)} ${op.type} already exists.`,
          );
          return;
        }
        const id = createId();
        addedEdges.add(id);
        edges.push({
          id,
          source: source.id,
          target: target.id,
          sourceHandle: null,
          targetHandle: null,
          type: UML_EDGE_TYPE,
          data: { relation: op.type },
        });
        counts.relations++;
        return;
      }
      case 'removeRelation': {
        if (!edges.some((e) => e.id === op.id)) {
          errors.push(`${at}: no relation with id "${op.id}".`);
          return;
        }
        edges = edges.filter((e) => e.id !== op.id);
        if (addedEdges.delete(op.id)) counts.relations--;
        else counts.removedRelations++;
        return;
      }
    }
  });

  const labelOf = (id: string) => nodes.find((n) => n.id === id)?.data.label ?? id;
  for (const type of [RELATION_INCLUDE, RELATION_GENERALIZATION] as const) {
    const cycle = findCycle(
      edges
        .filter((e) => e.data.relation === type)
        .map((e) => [labelOf(e.source), labelOf(e.target)] as [string, string]),
    );
    if (cycle) {
      errors.push(
        `Cycle of ${type} relations: ${cycle.map((n) => `"${n}"`).join(' → ')}. ${type} must not form a cycle.`,
      );
    }
  }

  if (errors.length > 0) return { ok: false, errors };

  const hasUseCase = nodes.some((n) => n.type === KIND_USECASE);
  const next =
    wasEmpty && hasUseCase
      ? buildFromEmpty(nodes, edges, input.systemName)
      : placeIncrementally(nodes, edges, addedNodes, addedEdges);

  const parsed = diagramContentSchema.safeParse(next);
  if (!parsed.success) return { ok: false, errors: ['The edit produced an invalid diagram.'] };

  return { ok: true, content: parsed.data, summary: summarize(counts) };
};
