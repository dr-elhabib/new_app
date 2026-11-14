import * as React from 'react';
import { Bold, Italic, List } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OdooHtmlProps {
  value?: string;
  onChange?: (html: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  className?: string;
}

export const OdooHtml: React.FC<OdooHtmlProps> = ({
  value = '',
  onChange,
  placeholder,
  readOnly = false,
  className,
}) => {
  const editorRef = React.useRef<HTMLDivElement>(null);

  // Sync value to contenteditable when value prop changes externally
  React.useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value;
    }
  }, [value]);

  const handleInput = () => {
    if (editorRef.current) {
      onChange?.(editorRef.current.innerHTML);
    }
  };

  const handleFormat = (command: string) => {
    document.execCommand(command, false);
    handleInput();
  };

  if (readOnly) {
    return (
      <div
        className={cn(
          'min-h-[60px] p-3 text-sm text-foreground bg-muted/20 border border-border/50 rounded-md text-start',
          className
        )}
        dangerouslySetInnerHTML={{ __html: value }}
      />
    );
  }

  return (
    <div
      className={cn(
        'w-full border border-input rounded-md bg-background overflow-hidden transition-colors focus-within:border-ring focus-within:ring-1 focus-within:ring-ring',
        className
      )}
    >
      {/* Formatting Toolbar */}
      <div
        className="flex items-center gap-1 border-b border-border bg-muted/30 px-2 py-1"
        role="toolbar"
        aria-label="أدوات التنسيق"
      >
        <button
          type="button"
          aria-label="غامق"
          title="غامق (Ctrl+B)"
          onMouseDown={(e) => {
            e.preventDefault();
            handleFormat('bold');
          }}
          className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
        >
          <Bold className="h-4 w-4" />
        </button>

        <button
          type="button"
          aria-label="مائل"
          title="مائل (Ctrl+I)"
          onMouseDown={(e) => {
            e.preventDefault();
            handleFormat('italic');
          }}
          className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
        >
          <Italic className="h-4 w-4" />
        </button>

        <button
          type="button"
          aria-label="قائمة"
          title="قائمة نقطية"
          onMouseDown={(e) => {
            e.preventDefault();
            handleFormat('insertUnorderedList');
          }}
          className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
        >
          <List className="h-4 w-4" />
        </button>
      </div>

      {/* Editable Content */}
      <div
        ref={editorRef}
        contentEditable={true}
        role="textbox"
        aria-label="محرر نصوص"
        aria-multiline="true"
        onInput={handleInput}
        data-placeholder={placeholder}
        className="min-h-[120px] p-3 text-sm text-foreground focus:outline-none focus:ring-0 text-start empty:before:content-[attr(data-placeholder)] empty:before:text-muted-foreground empty:before:pointer-events-none"
      />
    </div>
  );
};
