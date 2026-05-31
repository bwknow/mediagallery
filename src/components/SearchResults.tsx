import React from 'react';
import { File as FileIcon, ChevronRight, Database, ArrowRight } from 'lucide-react';
import { IndexedEntry } from '@/lib/searchIndex';

interface Props {
  query: string;
  results: IndexedEntry[];
  onJump: (folderPath: string) => void;
  onClose: () => void;
}

const breadcrumb = (path: string) => path.split('/').filter(Boolean).join(' › ');

const formatDate = (iso?: string) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

const highlight = (text: string, q: string) => {
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-sky-200 dark:bg-sky-700 text-inherit px-0.5 rounded">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
};

const SearchResults: React.FC<Props> = ({ query, results, onJump, onClose }) => {
  if (!query.trim()) return null;
  return (
    <div className="absolute left-0 right-0 top-full mt-1 z-30 max-h-[400px] overflow-y-auto rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl">
      <div className="px-3 py-2 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1">
        <Database className="w-3 h-3" />
        Global search index · {results.length} match{results.length === 1 ? '' : 'es'}
      </div>
      {results.length === 0 ? (
        <div className="px-3 py-6 text-sm text-slate-500 text-center">
          No indexed files match &quot;{query}&quot;. Connect a folder and rebuild the index to search your disk.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {results.map((r) => (
            <li key={r.id}>
              <button
                onClick={() => {
                  onJump(r.folderPath);
                  onClose();
                }}
                className="w-full text-left px-3 py-2 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-start gap-3 group"
              >
                <FileIcon className="w-4 h-4 mt-0.5 text-sky-500 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                    {highlight(r.name, query)}
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                    <ChevronRight className="w-3 h-3" />
                    <span className="truncate">{breadcrumb(r.folderPath)}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-1 text-[10px] text-slate-400">
                    <span className="uppercase">{r.ext}</span>
                    {r.width && r.height && (
                      <span>{r.width} × {r.height}</span>
                    )}
                    {formatDate(r.capturedAt) && (
                      <span>Shot {formatDate(r.capturedAt)}</span>
                    )}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-sky-500 mt-1" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default SearchResults;
