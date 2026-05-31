import React, { useEffect, useState } from 'react';
import { MediaItem } from '@/lib/fileSystem';
import { useMedia } from '@/contexts/MediaContext';
import { X } from 'lucide-react';

interface Props {
  item: MediaItem | null;
  onClose: () => void;
}

const CommentsDialog: React.FC<Props> = ({ item, onClose }) => {
  const { comments, setComment } = useMedia();
  const [text, setText] = useState('');

  useEffect(() => {
    if (item) setText(comments[item.id] || '');
  }, [item, comments]);

  if (!item) return null;

  const save = () => {
    setComment(item.id, text);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-semibold text-slate-900 dark:text-white">Comments</h3>
          <button onClick={onClose} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 mb-2 truncate">{item.name}</p>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            placeholder="Write a comment..."
            className="w-full p-3 text-sm rounded-md bg-slate-100 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-sky-400 resize-none"
          />
        </div>
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <button onClick={onClose} className="px-3 py-1.5 text-sm rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
            Cancel
          </button>
          <button onClick={save} className="px-4 py-1.5 text-sm rounded-md bg-sky-500 text-white hover:bg-sky-600">
            Save
          </button>
        </div>
      </div>
    </div>
  );
};

export default CommentsDialog;
