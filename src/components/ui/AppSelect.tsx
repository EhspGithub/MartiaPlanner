import React, {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useMemo,
  useId,
  useCallback,
} from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';

export interface AppSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
  group?: string;
}

export interface AppSelectProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  options?: AppSelectOption[];
  children?: React.ReactNode;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  menuClassName?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  title?: string;
  required?: boolean;
}

function extractTextFromNode(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractTextFromNode).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractTextFromNode(node.props.children);
  }
  return '';
}

interface OptionChildProps {
  children?: React.ReactNode;
  label?: string;
  value?: string | number | null;
  disabled?: boolean;
}

function parseOptionsFromChildren(
  children: React.ReactNode,
  currentGroup?: string
): AppSelectOption[] {
  const result: AppSelectOption[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    const props = child.props as OptionChildProps;
    if (child.type === React.Fragment) {
      result.push(...parseOptionsFromChildren(props.children, currentGroup));
      return;
    }
    if (child.type === 'optgroup') {
      const groupLabel = typeof props.label === 'string' ? props.label : undefined;
      result.push(...parseOptionsFromChildren(props.children, groupLabel));
      return;
    }
    if (child.type === 'option') {
      const label = extractTextFromNode(props.children).trim();
      const rawValue =
        props.value !== undefined && props.value !== null
          ? String(props.value)
          : label;
      result.push({
        value: rawValue,
        label: label || rawValue,
        disabled: Boolean(props.disabled),
        group: currentGroup,
      });
    }
  });
  return result;
}

interface MenuPosition {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: 'bottom' | 'top';
}

export const AppSelect: React.FC<AppSelectProps> = ({
  id,
  name,
  value,
  onChange,
  options: propOptions,
  children,
  disabled = false,
  placeholder,
  className = '',
  menuClassName = '',
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  title,
}) => {
  const generatedId = useId();
  const listboxId = `mp-select-list-${generatedId}`;

  const options = useMemo<AppSelectOption[]>(() => {
    if (propOptions) return propOptions;
    return parseOptionsFromChildren(children);
  }, [propOptions, children]);

  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectedIndex = useMemo(
    () => options.findIndex((o) => o.value === value),
    [options, value]
  );
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;
  const displayLabel = selectedOption?.label ?? placeholder ?? options[0]?.label ?? '';

  const computeMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 8;
    const gap = 6;
    const desiredMaxH = 268;

    const spaceBelow = vh - rect.bottom - margin - gap;
    const spaceAbove = rect.top - margin - gap;
    const openUpward = spaceBelow < 160 && spaceAbove > spaceBelow;

    const width = Math.min(Math.max(rect.width, 148), vw - margin * 2);
    // Align right edge with trigger right edge in RTL, clamped inside viewport
    let left = rect.right - width;
    if (left < margin) left = margin;
    if (left + width > vw - margin) left = Math.max(margin, vw - margin - width);

    if (openUpward) {
      setMenuPos({
        bottom: vh - rect.top + gap,
        left,
        width,
        maxHeight: Math.max(120, Math.min(desiredMaxH, spaceAbove)),
        placement: 'top',
      });
    } else {
      setMenuPos({
        top: rect.bottom + gap,
        left,
        width,
        maxHeight: Math.max(120, Math.min(desiredMaxH, spaceBelow)),
        placement: 'bottom',
      });
    }
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    computeMenuPosition();
  }, [isOpen, computeMenuPosition, options.length]);

  useEffect(() => {
    if (!isOpen) return;

    const handleReposition = () => computeMenuPosition();
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setIsOpen(false);
    };
    const handleKeyDownGlobal = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    document.addEventListener('mousedown', handlePointerDown, true);
    document.addEventListener('touchstart', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDownGlobal, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      document.removeEventListener('mousedown', handlePointerDown, true);
      document.removeEventListener('touchstart', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDownGlobal, true);
    };
  }, [isOpen, computeMenuPosition]);

  // Sync highlighted option & scroll into view when opened
  useEffect(() => {
    if (!isOpen) return;
    const initialIdx =
      selectedIndex >= 0 && !options[selectedIndex]?.disabled
        ? selectedIndex
        : options.findIndex((o) => !o.disabled);
    setHighlightedIndex(initialIdx);
    const raf = window.requestAnimationFrame(() => {
      if (initialIdx >= 0 && optionRefs.current[initialIdx]) {
        optionRefs.current[initialIdx]?.scrollIntoView({ block: 'nearest' });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [isOpen, selectedIndex, options]);

  useEffect(() => {
    if (disabled && isOpen) {
      setIsOpen(false);
    }
  }, [disabled, isOpen]);

  const moveHighlight = (delta: 1 | -1) => {
    if (options.length === 0) return;
    let next = highlightedIndex;
    for (let i = 0; i < options.length; i++) {
      next = (next + delta + options.length) % options.length;
      if (!options[next]?.disabled) {
        setHighlightedIndex(next);
        optionRefs.current[next]?.scrollIntoView({ block: 'nearest' });
        return;
      }
    }
  };

  const commitOption = (opt: AppSelectOption) => {
    if (opt.disabled) return;
    setIsOpen(false);
    if (opt.value !== value) {
      onChange(opt.value);
    }
    triggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else {
        moveHighlight(1);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else {
        moveHighlight(-1);
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else if (highlightedIndex >= 0 && options[highlightedIndex]) {
        commitOption(options[highlightedIndex]);
      }
    } else if (e.key === 'Tab' && isOpen) {
      setIsOpen(false);
    } else if (e.key === 'Home' && isOpen) {
      e.preventDefault();
      const firstIdx = options.findIndex((o) => !o.disabled);
      if (firstIdx >= 0) {
        setHighlightedIndex(firstIdx);
        optionRefs.current[firstIdx]?.scrollIntoView({ block: 'nearest' });
      }
    } else if (e.key === 'End' && isOpen) {
      e.preventDefault();
      for (let i = options.length - 1; i >= 0; i--) {
        if (!options[i].disabled) {
          setHighlightedIndex(i);
          optionRefs.current[i]?.scrollIntoView({ block: 'nearest' });
          break;
        }
      }
    }
  };

  // Preserve visual groups if optgroups were used
  let lastRenderedGroup: string | undefined;

  return (
    <>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        dir="rtl"
        disabled={disabled}
        title={title}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls={isOpen ? listboxId : undefined}
        onClick={() => {
          if (!disabled) setIsOpen((prev) => !prev);
        }}
        onKeyDown={handleTriggerKeyDown}
        className={`mp-select-trigger font-sans inline-flex items-center justify-between gap-2 text-right transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mp-brand-500)]/30 focus-visible:border-[var(--mp-input-focus)] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer ${
          isOpen ? 'border-[var(--mp-input-focus)] ring-2 ring-[var(--mp-brand-500)]/20' : ''
        } ${className}`}
      >
        <span className="truncate min-w-0 flex-1 text-right">{displayLabel}</span>
        <ChevronDown
          aria-hidden="true"
          className={`w-3.5 h-3.5 shrink-0 text-[var(--mp-ink-muted)] transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[var(--mp-brand-600)] dark:text-violet-300' : ''
          }`}
        />
      </button>

      {isOpen &&
        menuPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            dir="rtl"
            style={{
              position: 'fixed',
              top: menuPos.top !== undefined ? `${menuPos.top}px` : undefined,
              bottom: menuPos.bottom !== undefined ? `${menuPos.bottom}px` : undefined,
              left: `${menuPos.left}px`,
              width: `${menuPos.width}px`,
              maxHeight: `${menuPos.maxHeight}px`,
            }}
            className={`mp-select-menu z-[220] overflow-y-auto rounded-2xl border border-[var(--mp-border-strong)] bg-[var(--mp-surface)] dark:bg-[#1b173a] p-1.5 font-sans text-right shadow-[0_14px_34px_-10px_rgba(30,24,70,0.22)] dark:shadow-[0_18px_42px_-10px_rgba(0,0,0,0.62)] ${menuClassName}`}
          >
            {options.length === 0 ? (
              <div className="px-3 py-2.5 text-xs font-medium text-[var(--mp-ink-muted)] text-center">
                موردی برای انتخاب وجود ندارد
              </div>
            ) : (
              options.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === highlightedIndex;
                const showGroupHeader = opt.group && opt.group !== lastRenderedGroup;
                if (opt.group) lastRenderedGroup = opt.group;

                return (
                  <React.Fragment key={`${opt.value}-${idx}`}>
                    {showGroupHeader && (
                      <div className="px-2.5 pt-2 pb-1 text-[10.5px] font-black text-[var(--mp-ink-muted)] select-none">
                        {opt.group}
                      </div>
                    )}
                    <button
                      ref={(el) => {
                        optionRefs.current[idx] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      aria-disabled={opt.disabled || undefined}
                      disabled={opt.disabled}
                      onMouseEnter={() => {
                        if (!opt.disabled) setHighlightedIndex(idx);
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        commitOption(opt);
                      }}
                      className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-right text-xs sm:text-[13px] leading-snug transition-colors duration-100 select-none ${
                        opt.disabled
                          ? 'opacity-45 cursor-not-allowed text-[var(--mp-ink-muted)]'
                          : isSelected
                          ? 'bg-[var(--mp-surface-tint)]/85 dark:bg-violet-500/22 text-[var(--mp-brand-700)] dark:text-violet-200 font-extrabold cursor-pointer'
                          : isHighlighted
                          ? 'bg-[var(--mp-surface-soft)] dark:bg-white/8 text-[var(--mp-ink-primary)] dark:text-white font-semibold cursor-pointer'
                          : 'text-[var(--mp-ink-primary)] dark:text-slate-100 font-medium hover:bg-[var(--mp-surface-soft)] dark:hover:bg-white/8 cursor-pointer'
                      }`}
                    >
                      <span className="min-w-0 flex-1 break-words">{opt.label}</span>
                      {isSelected && (
                        <Check
                          aria-hidden="true"
                          className="w-3.5 h-3.5 shrink-0 text-[var(--mp-brand-600)] dark:text-violet-300"
                        />
                      )}
                    </button>
                  </React.Fragment>
                );
              })
            )}
          </div>,
          document.body
        )}
    </>
  );
};
