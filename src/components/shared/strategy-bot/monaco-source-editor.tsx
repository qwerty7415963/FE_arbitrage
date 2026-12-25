'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Skeleton } from '@/components/ui/skeleton';
import type * as Monaco from 'monaco-editor';

type MonacoModule = typeof import('monaco-editor');

interface MonacoSourceEditorProps {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  readOnly?: boolean;
  height?: number;
  id?: string;
}

let languageRegistered = false;

function registerAssemblyScript(monaco: MonacoModule) {
  if (languageRegistered) return;
  languageRegistered = true;
  monaco.languages.register({ id: 'assemblyscript', extensions: ['.asc', '.ts'] });
  monaco.languages.setLanguageConfiguration('assemblyscript', {
    comments: { lineComment: '//', blockComment: ['/*', '*/'] },
    brackets: [
      ['{', '}'],
      ['[', ']'],
      ['(', ')'],
    ],
    autoClosingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '(', close: ')' },
      { open: '"', close: '"' },
      { open: "'", close: "'" },
    ],
  });
  const language: Monaco.languages.IMonarchLanguage = {
    defaultToken: '',
    tokenPostfix: '.asc',
    keywords: [
      'const',
      'let',
      'var',
      'function',
      'export',
      'declare',
      'import',
      'from',
      'class',
      'extends',
      'implements',
      'interface',
      'enum',
      'if',
      'else',
      'for',
      'while',
      'do',
      'return',
      'break',
      'continue',
      'new',
      'delete',
      'typeof',
      'instanceof',
      'as',
      'is',
      'null',
      'true',
      'false',
      'this',
      'super',
      'static',
      'private',
      'public',
      'protected',
      'readonly',
      'get',
      'set',
      'namespace',
      'type',
      'abstract',
      'override',
      'operator',
      'throw',
      'try',
      'catch',
      'finally',
      'switch',
      'case',
      'default',
    ],
    typeKeywords: [
      'i8',
      'i16',
      'i32',
      'i64',
      'u8',
      'u16',
      'u32',
      'u64',
      'f32',
      'f64',
      'bool',
      'string',
      'void',
      'usize',
      'isize',
      'v128',
      'Array',
      'StaticArray',
      'Map',
      'Set',
      'TypedArray',
    ],
    operators: [
      '=',
      '>',
      '<',
      '!',
      '~',
      '?',
      ':',
      '==',
      '<=',
      '>=',
      '!=',
      '&&',
      '||',
      '++',
      '--',
      '+',
      '-',
      '*',
      '/',
      '&',
      '|',
      '^',
      '%',
      '<<',
      '>>',
      '>>>',
      '+=',
      '-=',
      '*=',
      '/=',
      '%=',
      '&=',
      '|=',
      '^=',
      '=>',
    ],
    symbols: /[=><!~?:&|+\-*/^%]+/,
    tokenizer: {
      root: [
        [
          /[a-zA-Z_$][\w$]*/,
          {
            cases: {
              '@typeKeywords': 'type.identifier',
              '@keywords': 'keyword',
              '@default': 'identifier',
            },
          },
        ],
        { include: '@whitespace' },
        [/[{}()[\]]/, '@brackets'],
        [/[<>](?!@symbols)/, '@brackets'],
        [/@symbols/, { cases: { '@operators': 'operator', '@default': '' } }],
        [/\d*\.\d+([eE][-+]?\d+)?/, 'number.float'],
        [/0[xX][0-9a-fA-F]+/, 'number.hex'],
        [/\d+/, 'number'],
        [/[;,.]/, 'delimiter'],
        [/"([^"\\]|\\.)*$/, 'string.invalid'],
        [/"/, { token: 'string.quote', bracket: '@open', next: '@string' }],
        [/'[^']*'/, 'string'],
      ],
      whitespace: [
        [/[ \t\r\n]+/, ''],
        [/\/\*/, 'comment', '@comment'],
        [/\/\/.*$/, 'comment'],
      ],
      comment: [
        [/[^/*]+/, 'comment'],
        [/\*\//, 'comment', '@pop'],
        [/[/*]/, 'comment'],
      ],
      string: [
        [/[^\\"]+/, 'string'],
        [/\\./, 'string.escape.invalid'],
        [/"/, { token: 'string.quote', bracket: '@close', next: '@pop' }],
      ],
    },
  };
  monaco.languages.setMonarchTokensProvider('assemblyscript', language);
}

export function MonacoSourceEditor({
  value,
  onChange,
  ariaLabel,
  readOnly = false,
  height = 420,
  id,
}: MonacoSourceEditorProps) {
  const t = useTranslations('strategyBot');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const ariaLabelRef = useRef(ariaLabel);
  const readOnlyRef = useRef(readOnly);
  const [status, setStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    ariaLabelRef.current = ariaLabel;
  }, [ariaLabel]);

  useEffect(() => {
    readOnlyRef.current = readOnly;
  }, [readOnly]);

  useEffect(() => {
    let disposed = false;
    let editor: Monaco.editor.IStandaloneCodeEditor | null = null;

    async function setup() {
      try {
        const monaco = await import('monaco-editor');
        if (disposed || !containerRef.current) return;
        const globalScope = window as unknown as {
          MonacoEnvironment?: { getWorker: () => Worker };
        };
        globalScope.MonacoEnvironment = {
          getWorker: () =>
            new Worker(new URL('monaco-editor/esm/vs/editor/editor.worker.js', import.meta.url), {
              type: 'module',
            }),
        };
        registerAssemblyScript(monaco);
        const dark = document.documentElement.classList.contains('dark');
        editor = monaco.editor.create(containerRef.current, {
          value: valueRef.current,
          language: 'assemblyscript',
          theme: dark ? 'vs-dark' : 'vs',
          readOnly: readOnlyRef.current,
          automaticLayout: true,
          minimap: { enabled: false },
          fontSize: 13,
          tabSize: 2,
          scrollBeyondLastLine: false,
          wordWrap: 'on',
          ariaLabel: ariaLabelRef.current,
          padding: { top: 8, bottom: 8 },
        });
        editor.onDidChangeModelContent(() => {
          const next = editor?.getValue() ?? '';
          if (next !== valueRef.current) onChangeRef.current(next);
        });
        editorRef.current = editor;
        if (!disposed) setStatus('ready');
      } catch {
        if (!disposed) setStatus('fallback');
      }
    }

    void setup();

    return () => {
      disposed = true;
      editor?.dispose();
      editorRef.current = null;
    };
  }, []);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    if (editor.getValue() !== value) {
      editor.setValue(value);
    }
  }, [value]);

  useEffect(() => {
    editorRef.current?.updateOptions({ readOnly, ariaLabel });
  }, [readOnly, ariaLabel]);

  if (status === 'fallback') {
    return (
      <div className="flex flex-col gap-1">
        <p className="text-muted-foreground text-xs" role="status">
          {t('editorFallbackNotice')}
        </p>
        <textarea
          id={id}
          aria-label={ariaLabel}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          readOnly={readOnly}
          spellCheck={false}
          style={{ height }}
          className="border-border-strong bg-surface text-text-primary focus-visible:border-focus-ring w-full resize-y rounded-lg border p-3 font-mono text-xs leading-5 outline-none focus-visible:ring-2"
        />
      </div>
    );
  }

  return (
    <div className="border-border-strong relative overflow-hidden rounded-lg border">
      {status === 'loading' ? (
        <div
          className="bg-surface absolute inset-0 z-10 flex items-center justify-center"
          role="status"
        >
          <Skeleton className="h-full w-full rounded-none" />
          <span className="text-muted-foreground absolute text-xs">{t('editorLoading')}</span>
        </div>
      ) : null}
      <div
        ref={containerRef}
        id={id}
        style={{ height }}
        className="w-full"
        data-testid="monaco-source-editor"
      />
    </div>
  );
}
