import fs from 'node:fs';
import path from 'node:path';

interface MdastNode {
  type: string;
  value?: string;
  url?: string;
  alt?: string | null;
  title?: string | null;
  children?: MdastNode[];
  data?: Record<string, unknown>;
}

interface VFileLike {
  history?: string[];
  path?: string;
}

const WIKILINK_IMAGE_RE = /!\[\[([^[\]]+)\]\]/g;
const CALLOUT_HEADER_RE = /^\[!([A-Za-z]+)\](?:[ \t]+([^\n]*))?/;

const CALLOUT_LABELS: Record<string, string> = {
  note: '实务提示',
  tip: '操作建议',
  important: '重要提示',
  warning: '风险提示',
  caution: '合规警示',
};

function parseWikiImageTarget(rawInner: string): {
  target: string;
  caption: string;
  width?: number;
} {
  const parts = rawInner
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
  const target = parts[0] ?? '';
  let caption = '';
  let width: number | undefined;

  for (const part of parts.slice(1)) {
    if (/^\d+$/.test(part)) {
      width = Number(part);
    } else if (!caption) {
      caption = part;
    }
  }

  return { target, caption, width };
}

function resolveAssetUrl(target: string, mdFilePath?: string): string {
  const cleanTarget = target.replace(/^\/+/, '');
  if (!mdFilePath) {
    return cleanTarget.startsWith('assets/')
      ? `../${cleanTarget}`
      : `../assets/${cleanTarget}`;
  }

  const mdDir = path.dirname(mdFilePath);
  const localCandidate = path.resolve(mdDir, cleanTarget);
  if (fs.existsSync(localCandidate)) {
    const rel = path.relative(mdDir, localCandidate).split(path.sep).join('/');
    return rel.startsWith('.') ? rel : `./${rel}`;
  }

  const contentAssetsDir = path.resolve(process.cwd(), 'content/assets');
  const assetName = cleanTarget.replace(/^assets\//, '');
  const assetCandidate = path.resolve(contentAssetsDir, assetName);
  if (fs.existsSync(assetCandidate)) {
    const rel = path.relative(mdDir, assetCandidate).split(path.sep).join('/');
    return rel.startsWith('.') ? rel : `./${rel}`;
  }

  return cleanTarget.startsWith('assets/')
    ? `../${cleanTarget}`
    : `../assets/${cleanTarget}`;
}

function createImageNode(
  rawInner: string,
  mdFilePath?: string
): { imageNode: MdastNode; caption: string } {
  const { target, caption, width } = parseWikiImageTarget(rawInner);
  const url = resolveAssetUrl(target, mdFilePath);
  const baseName = path.basename(target, path.extname(target));
  const imageNode: MdastNode = {
    type: 'image',
    url,
    alt: caption || baseName,
    data: width
      ? {
          hProperties: {
            style: `max-width: min(100%, ${width}px)`,
          },
        }
      : undefined,
  };
  return { imageNode, caption };
}

function transformWikiImagesInChildren(
  children: MdastNode[],
  mdFilePath?: string
): MdastNode[] {
  const next: MdastNode[] = [];
  for (const child of children) {
    if (child.type === 'text' && child.value && child.value.includes('![[')) {
      let lastIndex = 0;
      const value = child.value;
      WIKILINK_IMAGE_RE.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = WIKILINK_IMAGE_RE.exec(value)) !== null) {
        if (match.index > lastIndex) {
          next.push({ type: 'text', value: value.slice(lastIndex, match.index) });
        }
        const { imageNode } = createImageNode(match[1], mdFilePath);
        next.push(imageNode);
        lastIndex = match.index + match[0].length;
      }
      if (lastIndex < value.length) {
        next.push({ type: 'text', value: value.slice(lastIndex) });
      }
    } else {
      next.push(child);
    }
  }
  return next;
}

function transformCalloutBlockquote(node: MdastNode): void {
  if (node.type !== 'blockquote' || !node.children || node.children.length === 0) {
    return;
  }
  const firstChild = node.children[0];
  if (firstChild.type !== 'paragraph' || !firstChild.children || firstChild.children.length === 0) {
    return;
  }
  const firstTextNode = firstChild.children[0];
  if (firstTextNode.type !== 'text' || !firstTextNode.value) {
    return;
  }

  const headerMatch = firstTextNode.value.match(CALLOUT_HEADER_RE);
  if (!headerMatch) {
    return;
  }

  const rawType = headerMatch[1].toLowerCase();
  const explicitTitle = (headerMatch[2] || '').trim();
  const titleText = explicitTitle || CALLOUT_LABELS[rawType] || rawType.toUpperCase();

  // Strip the `[!TYPE] title` prefix line from the first text node
  const restOfFirstText = firstTextNode.value.slice(headerMatch[0].length).replace(/^\r?\n/, '');
  const updatedFirstParagraphChildren = [...firstChild.children];
  if (restOfFirstText) {
    updatedFirstParagraphChildren[0] = { ...firstTextNode, value: restOfFirstText };
  } else {
    updatedFirstParagraphChildren.shift();
  }

  const bodyChildren: MdastNode[] = [];
  if (updatedFirstParagraphChildren.length > 0) {
    bodyChildren.push({
      ...firstChild,
      children: updatedFirstParagraphChildren,
    });
  }
  bodyChildren.push(...node.children.slice(1));

  node.data = {
    hName: 'aside',
    hProperties: {
      className: ['callout', `callout-${rawType}`],
    },
  };
  node.children = [
    {
      type: 'paragraph',
      data: {
        hName: 'p',
        hProperties: { className: ['callout-title'] },
      },
      children: [{ type: 'text', value: titleText }],
    },
    {
      type: 'blockquote',
      data: {
        hName: 'div',
        hProperties: { className: ['callout-body'] },
      },
      children: bodyChildren,
    },
  ];
}

function walkAndTransform(node: MdastNode, mdFilePath?: string): void {
  if (!node.children) return;

  for (let i = 0; i < node.children.length; i++) {
    const child = node.children[i];

    if (child.type === 'blockquote') {
      transformCalloutBlockquote(child);
    }

    if (
      child.type === 'paragraph' &&
      child.children &&
      child.children.length === 1 &&
      child.children[0].type === 'text' &&
      child.children[0].value
    ) {
      const trimmed = child.children[0].value.trim();
      const soleMatch = trimmed.match(/^!\[\[([^[\]]+)\]\]$/);
      if (soleMatch) {
        const { imageNode, caption } = createImageNode(soleMatch[1], mdFilePath);
        const figureChildren: MdastNode[] = [imageNode];
        if (caption) {
          figureChildren.push({
            type: 'emphasis',
            data: { hName: 'figcaption' },
            children: [{ type: 'text', value: caption }],
          });
        }
        node.children[i] = {
          type: 'paragraph',
          data: { hName: 'figure' },
          children: figureChildren,
        };
        continue;
      }
    }

    if (child.children) {
      child.children = transformWikiImagesInChildren(child.children, mdFilePath);
      walkAndTransform(child, mdFilePath);
    }
  }
}

export function remarkObsidian() {
  return (tree: MdastNode, file: VFileLike) => {
    const mdFilePath = file.history?.[0] || file.path;
    walkAndTransform(tree, mdFilePath);
  };
}
