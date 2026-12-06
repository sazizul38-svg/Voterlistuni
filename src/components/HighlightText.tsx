import React from 'react';
import { getHighlightSegments } from '../utils/search';

interface HighlightTextProps {
  text: string;
  query: string;
  highlightEnabled?: boolean;
  emptyFallback?: string;
}

export const HighlightText: React.FC<HighlightTextProps> = ({
  text,
  query,
  highlightEnabled = true,
  emptyFallback = 'উল্লেখ নেই',
}) => {
  if (!text) {
    return <span className="text-slate-400 dark:text-slate-500 font-normal">{emptyFallback}</span>;
  }

  if (!highlightEnabled || !query.trim()) {
    return <>{text}</>;
  }

  const segments = getHighlightSegments(text, query);
  return (
    <>
      {segments.map((segment, idx) =>
        segment.highlighted ? (
          <mark
            key={idx}
            className="bg-amber-200/90 dark:bg-amber-400/90 text-slate-950 rounded-xs px-0.5 font-semibold"
          >
            {segment.text}
          </mark>
        ) : (
          <React.Fragment key={idx}>{segment.text}</React.Fragment>
        )
      )}
    </>
  );
};
