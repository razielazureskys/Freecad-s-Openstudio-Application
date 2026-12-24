import {ParsedSymbol, WorkbenchFile} from '../types/workbench';

/**
 * Extracts classes, dataclasses, protocols, enums, functions, and methods
 * directly from Python module source code with line numbers and docstring lead lines.
 */
export function parsePythonSymbols(file: WorkbenchFile): ParsedSymbol[] {
  if (file.language !== 'python') return [];

  const lines = file.content.split('\n');
  const symbols: ParsedSymbol[] = [];
  let activeClass: string | null = null;
  let lastDecorator = '';

  const readDocstringSummary = (startIdx: number): string => {
    for (let i = startIdx; i < Math.min(startIdx + 4, lines.length); i++) {
      const trimmed = lines[i].trim();
      if (!trimmed) continue;
      if (trimmed.startsWith('"""') || trimmed.startsWith("'''")) {
        const delim = trimmed.slice(0, 3);
        const rest = trimmed.slice(3);
        const close = rest.indexOf(delim);
        return (close >= 0 ? rest.slice(0, close) : rest).trim();
      }
      break;
    }
    return '';
  };

  for (let idx = 0; idx < lines.length; idx++) {
    const raw = lines[idx];
    const trimmed = raw.trim();
    const indent = raw.search(/\S/);
    if (indent === -1) continue;

    if (trimmed.startsWith('@')) {
      lastDecorator = trimmed;
      continue;
    }

    if (trimmed.startsWith('class ')) {
      const match = /^class\s+([A-Za-z_][A-Za-z0-9_]*)(?:\(([^)]*)\))?:/.exec(trimmed);
      if (match) {
        const name = match[1];
        const bases = match[2] || '';
        let kind: ParsedSymbol['kind'] = 'class';
        if (lastDecorator.includes('dataclass')) kind = 'dataclass';
        else if (bases.includes('Protocol')) kind = 'protocol';
        else if (bases.includes('Enum')) kind = 'enum';

        symbols.push({
          name,
          kind,
          line: idx + 1,
          signature: trimmed.replace(/:$/, ''),
          docstring: readDocstringSummary(idx + 1),
        });
        activeClass = indent === 0 ? name : activeClass;
        lastDecorator = '';
        continue;
      }
    }

    if (trimmed.startsWith('def ')) {
      const match = /^def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/.exec(trimmed);
      if (match) {
        const isMethod = indent > 0 && activeClass !== null;
        if (indent === 0) activeClass = null;

        symbols.push({
          name: match[1],
          kind: isMethod ? 'method' : 'function',
          line: idx + 1,
          signature: trimmed.replace(/:$/, ''),
          docstring: readDocstringSummary(idx + 1),
          parent: isMethod ? activeClass || undefined : undefined,
        });
        lastDecorator = '';
        continue;
      }
    }

    if (indent === 0 && !trimmed.startsWith('#')) {
      activeClass = null;
      lastDecorator = '';
    }
  }

  return symbols;
}
