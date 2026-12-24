import {FileLanguage} from '../types/workbench';

export type TokenType =
  | 'plain'
  | 'keyword'
  | 'string'
  | 'comment'
  | 'number'
  | 'decorator'
  | 'type'
  | 'func'
  | 'tag'
  | 'attr'
  | 'heading';

export interface HighlightToken {
  type: TokenType;
  text: string;
}

const PY_KEYWORDS = new Set([
  'from', 'import', 'as', 'class', 'def', 'return', 'if', 'elif', 'else',
  'for', 'in', 'while', 'try', 'except', 'finally', 'raise', 'with',
  'None', 'True', 'False', 'and', 'or', 'not', 'is', 'pass', 'continue',
  'break', 'lambda', 'yield', 'assert', 'self', 'super', '__future__',
]);

const PY_TYPES = new Set([
  'str', 'int', 'float', 'bool', 'dict', 'list', 'tuple', 'set', 'Any',
  'Dict', 'List', 'Optional', 'Tuple', 'Sequence', 'Iterable', 'Callable',
  'Set', 'Path', 'Enum', 'Protocol', 'Vector3D', 'Point3D',
]);

export function tokenizeLines(content: string, language: FileLanguage): HighlightToken[][] {
  const lines = content.replace(/\n$/, '').split('\n');
  if (language === 'python') return tokenizePython(lines);
  if (language === 'json') return lines.map(tokenizeJsonLine);
  if (language === 'xml' || language === 'svg') return lines.map(tokenizeXmlLine);
  return lines.map(tokenizeMarkdownLine);
}

function tokenizePython(lines: string[]): HighlightToken[][] {
  let inTripleQuote: string | null = null;

  return lines.map((line) => {
    const tokens: HighlightToken[] = [];
    let i = 0;

    if (inTripleQuote) {
      const endIdx = line.indexOf(inTripleQuote);
      if (endIdx === -1) {
        return [{type: 'comment', text: line}];
      }
      tokens.push({type: 'comment', text: line.slice(0, endIdx + 3)});
      i = endIdx + 3;
      inTripleQuote = null;
    }

    while (i < line.length) {
      const ch = line[i];

      // Triple-quoted docstring
      if (
        (line.startsWith('"""', i) || line.startsWith("'''", i))
      ) {
        const delim = line.slice(i, i + 3);
        const endIdx = line.indexOf(delim, i + 3);
        if (endIdx === -1) {
          tokens.push({type: 'comment', text: line.slice(i)});
          inTripleQuote = delim;
          break;
        }
        tokens.push({type: 'comment', text: line.slice(i, endIdx + 3)});
        i = endIdx + 3;
        continue;
      }

      // Single-line comment
      if (ch === '#') {
        tokens.push({type: 'comment', text: line.slice(i)});
        break;
      }

      // Decorator
      if (ch === '@' && line.slice(0, i).trim() === '') {
        const match = /^@[A-Za-z_][A-Za-z0-9_.]*/.exec(line.slice(i));
        if (match) {
          tokens.push({type: 'decorator', text: match[0]});
          i += match[0].length;
          continue;
        }
      }

      // Strings (with optional f/r prefix)
      if ((ch === 'f' || ch === 'r') && (line[i + 1] === '"' || line[i + 1] === "'")) {
        const quote = line[i + 1];
        let j = i + 2;
        while (j < line.length && (line[j] !== quote || line[j - 1] === '\\')) j++;
        tokens.push({type: 'string', text: line.slice(i, Math.min(j + 1, line.length))});
        i = j + 1;
        continue;
      }

      if (ch === '"' || ch === "'") {
        let j = i + 1;
        while (j < line.length && (line[j] !== ch || line[j - 1] === '\\')) j++;
        tokens.push({type: 'string', text: line.slice(i, Math.min(j + 1, line.length))});
        i = j + 1;
        continue;
      }

      // Number literal
      if (/[0-9]/.test(ch)) {
        const match = /^[0-9]+(\.[0-9]+)?([eE][+-]?[0-9]+)?/.exec(line.slice(i));
        if (match) {
          tokens.push({type: 'number', text: match[0]});
          i += match[0].length;
          continue;
        }
      }

      // Identifier
      if (/[A-Za-z_]/.test(ch)) {
        const match = /^[A-Za-z_][A-Za-z0-9_]*/.exec(line.slice(i));
        if (match) {
          const word = match[0];
          const prevNonSpace = tokens.length > 0 ? tokens[tokens.length - 1].text : '';
          const nextChar = line[i + word.length];
          if (PY_KEYWORDS.has(word)) {
            tokens.push({type: 'keyword', text: word});
          } else if (prevNonSpace === 'def' || prevNonSpace === 'class' || nextChar === '(') {
            tokens.push({type: PY_TYPES.has(word) ? 'type' : 'func', text: word});
          } else if (PY_TYPES.has(word)) {
            tokens.push({type: 'type', text: word});
          } else {
            tokens.push({type: 'plain', text: word});
          }
          i += word.length;
          continue;
        }
      }

      tokens.push({type: 'plain', text: ch});
      i++;
    }

    return tokens;
  });
}

function tokenizeJsonLine(line: string): HighlightToken[] {
  const tokens: HighlightToken[] = [];
  const regex = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
  let last = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > last) {
      tokens.push({type: 'plain', text: line.slice(last, match.index)});
    }
    if (match[1]) {
      tokens.push({type: match[2] ? 'attr' : 'string', text: match[1]});
      if (match[2]) tokens.push({type: 'plain', text: match[2]});
    } else if (match[3]) {
      tokens.push({type: 'keyword', text: match[3]});
    } else {
      tokens.push({type: 'number', text: match[0]});
    }
    last = regex.lastIndex;
  }
  if (last < line.length) {
    tokens.push({type: 'plain', text: line.slice(last)});
  }
  return tokens;
}

function tokenizeXmlLine(line: string): HighlightToken[] {
  const tokens: HighlightToken[] = [];
  const regex = /(<!--.*?-->)|(<\/?[A-Za-z0-9:_-]+|\??>|\/>)|([A-Za-z0-9:_-]+)(=)(".*?")/g;
  let last = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > last) {
      tokens.push({type: 'plain', text: line.slice(last, match.index)});
    }
    if (match[1]) {
      tokens.push({type: 'comment', text: match[1]});
    } else if (match[2]) {
      tokens.push({type: 'tag', text: match[2]});
    } else if (match[3]) {
      tokens.push({type: 'attr', text: match[3]});
      tokens.push({type: 'plain', text: match[4]});
      tokens.push({type: 'string', text: match[5]});
    }
    last = regex.lastIndex;
  }
  if (last < line.length) {
    tokens.push({type: 'plain', text: line.slice(last)});
  }
  return tokens;
}

function tokenizeMarkdownLine(line: string): HighlightToken[] {
  if (/^#{1,6}\s/.test(line)) {
    return [{type: 'heading', text: line}];
  }
  if (/^```/.test(line)) {
    return [{type: 'decorator', text: line}];
  }
  return [{type: 'plain', text: line}];
}

export const TOKEN_CLASS_MAP: Record<TokenType, string> = {
  plain: 'text-slate-200',
  keyword: 'text-[#93C5FD] font-medium',
  string: 'text-[#86EFAC]',
  comment: 'text-slate-400 italic',
  number: 'text-[#FCD34D]',
  decorator: 'text-[#C4B5FD]',
  type: 'text-[#67E8F9]',
  func: 'text-[#BFDBFE]',
  tag: 'text-[#93C5FD]',
  attr: 'text-[#67E8F9]',
  heading: 'text-[#93C5FD] font-semibold',
};
