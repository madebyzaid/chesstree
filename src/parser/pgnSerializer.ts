import type { MoveNode, RepertoireGame } from '../types/chess';

const DEFAULT_HEADER_ORDER = [
  'Event',
  'Site',
  'Date',
  'Round',
  'White',
  'Black',
  'Result',
];

function escapeHeaderValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

// PGN comments cannot contain braces
function sanitizeComment(comment: string): string {
  return comment.trim().replace(/\{/g, '(').replace(/\}/g, ')');
}

function formatMoveText(node: MoveNode, forceMoveNumber: boolean, opens = false): string {
  const parts: string[] = [];
  const before = node.before?.trim() ?? '';
  if (before && opens) parts.push(`{${sanitizeComment(before)}}`);
  if (node.color === 'w') {
    parts.push(`${node.moveNumber}. ${node.san}`);
  } else if (forceMoveNumber) {
    parts.push(`${node.moveNumber}... ${node.san}`);
  } else {
    parts.push(node.san);
  }

  for (const nag of node.nags) {
    parts.push(`$${nag}`);
  }

  // Outside the start of a variation, a leading comment has to follow its move
  const comment = [opens ? '' : before, node.comment.trim()].filter(Boolean).join(' ');
  if (comment) parts.push(`{${sanitizeComment(comment)}}`);

  return parts.join(' ');
}

function serializeSequence(
  first: MoveNode,
  siblingsOfFirst: MoveNode[],
  forceFirst: boolean,
): string {
  const chunks: string[] = [];
  let current: MoveNode | undefined = first;
  let sibs = siblingsOfFirst;
  let force = forceFirst;

  while (current) {
    chunks.push(formatMoveText(current, force, forceFirst && current === first && siblingsOfFirst.length === 0 && first.parentId !== null));
    for (const sib of sibs) {
      chunks.push(`(${serializeSequence(sib, [], true)})`);
    }
    const hadSibs = sibs.length > 0;
    if (current.children.length === 0) break;
    const nextPrimary: MoveNode = current.children[0];
    const nextVars: MoveNode[] = current.children.slice(1);
    force = hadSibs && nextPrimary.color === 'b';
    current = nextPrimary;
    sibs = nextVars;
  }

  return chunks.join(' ');
}

export function serializePgn(game: RepertoireGame): string {
  const headerKeys = [...game.headerOrder];
  if (headerKeys.length === 0) {
    for (const key of DEFAULT_HEADER_ORDER) {
      headerKeys.push(key);
    }
  }
  const seen = new Set(headerKeys);
  for (const key of Object.keys(game.headers)) {
    if (!seen.has(key)) {
      headerKeys.push(key);
      seen.add(key);
    }
  }

  const headerLines: string[] = [];
  for (const key of headerKeys) {
    const val = game.headers[key] ?? (key === 'Result' ? game.result : '?');
    headerLines.push(`[${key} "${escapeHeaderValue(val)}"]`);
  }

  const bodyParts: string[] = [];
  if (game.root.comment.trim()) {
    bodyParts.push(`{${sanitizeComment(game.root.comment)}}`);
  }

  if (game.root.children.length > 0) {
    const [primary, ...variations] = game.root.children;
    bodyParts.push(serializeSequence(primary, variations, true));
  }

  const resultToken = game.result || game.headers.Result || '*';
  bodyParts.push(resultToken);

  return `${headerLines.join('\n')}\n\n${bodyParts.join(' ')}\n`;
}
