'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';

export interface EduSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface EduSelectProps {
  id?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (e: { target: { value: string } }) => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
  variant?: 'default' | 'muted';
  containerClassName?: string;
  className?: string;
  placeholder?: string;
  'aria-label'?: string;
  children?: React.ReactNode;
}

function parseOptions(children: React.ReactNode): EduSelectOption[] {
  const result: EduSelectOption[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      const fragProps = child.props as { children?: React.ReactNode };
      result.push(...parseOptions(fragProps.children));
      return;
    }
    const props = child.props as {
      value?: string | number;
      disabled?: boolean;
      children?: React.ReactNode;
    };
    if (child.type === 'option') {
      const labelText =
        typeof props.children === 'string' || typeof props.children === 'number'
          ? String(props.children)
          : React.Children.toArray(props.children)
              .map((c) => (typeof c === 'string' || typeof c === 'number' ? String(c) : ''))
              .join('');
      const val = props.value !== undefined ? String(props.value) : labelText;
      result.push({
        value: val,
        label: labelText || val,
        disabled: Boolean(props.disabled),
      });
    } else if (child.type === 'optgroup' && props.children) {
      result.push(...parseOptions(props.children));
    }
  });
  return result;
}

export function EduSelect({
  id,
  value,
  defaultValue,
  onChange,
  disabled = false,
  size = 'md',
  variant = 'default',
  containerClassName = '',
  className = '',
  placeholder = 'Select an option',
  'aria-label': ariaLabel,
  children,
}: EduSelectProps) {
  const generatedId = useId();
  const listboxId = `${generatedId}-listbox`;
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const options = useMemo(() => parseOptions(children), [children]);
  const [uncontrolledValue, setUncontrolledValue] = useState<string>(
    defaultValue ?? options[0]?.value ?? ''
  );
  const currentValue = value !== undefined ? String(value) : uncontrolledValue;
  const selectedOption = options.find((o) => o.value === currentValue) ?? options[0] ?? null;

  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(0);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    openUpward: boolean;
  } | null>(null);

  const updateMenuPosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedHeight = Math.min(264, options.length * 40 + 16);
    const openUpward = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    const width = Math.max(rect.width, 168);
    const clampedLeft = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    setCoords({
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      left: clampedLeft,
      width,
      openUpward,
    });
  }, [options.length]);

  const toggleOpen = () => {
    if (disabled) return;
    if (open) {
      setOpen(false);
      return;
    }
    const currentIdx = Math.max(
      0,
      options.findIndex((o) => o.value === currentValue)
    );
    setHighlightedIndex(currentIdx);
    updateMenuPosition();
    setOpen(true);
  };

  const selectOption = useCallback(
    (opt: EduSelectOption) => {
      if (opt.disabled) return;
      if (value === undefined) {
        setUncontrolledValue(opt.value);
      }
      onChange?.({ target: { value: opt.value } });
      setOpen(false);
      triggerRef.current?.focus();
    },
    [onChange, value]
  );

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const handleScrollOrResize = () => {
      updateMenuPosition();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((idx) => (idx + 1) % Math.max(1, options.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex(
          (idx) => (idx - 1 + Math.max(1, options.length)) % Math.max(1, options.length)
        );
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const opt = options[highlightedIndex];
        if (opt) selectOption(opt);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, highlightedIndex, options, selectOption, updateMenuPosition]);

  const heightClass =
    size === 'sm' ? 'min-h-[38px] py-1.5 pl-3 pr-9 text-xs' : 'min-h-[42px] py-2 pl-3.5 pr-10 text-sm';

  const surfaceClass =
    variant === 'muted'
      ? 'bg-[#F5F8FB] hover:bg-[#EDF3F8] dark:bg-[#222222] dark:hover:bg-[#2E2E2E]'
      : 'bg-[#FFFFFF] hover:bg-[#F5F8FB] dark:bg-[#1E1E1E] dark:hover:bg-[#2A2A2A]';

  const menuPortal =
    typeof document !== 'undefined' &&
    createPortal(
      <AnimatePresence>
        {open && coords && (
          <motion.div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            initial={{ opacity: 0, y: coords.openUpward ? 6 : -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: coords.openUpward ? 4 : -4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: coords.width,
              transform: coords.openUpward ? 'translateY(-100%)' : undefined,
              zIndex: 90,
            }}
            className="max-h-64 overflow-y-auto rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-1.5 shadow-xl ring-1 ring-black/5 dark:border-[#3A3A3A] dark:bg-[#1E1E1E] dark:ring-white/10"
          >
            {options.length === 0 ? (
              <div className="px-3 py-2 text-xs text-[#668DAC]">No options available</div>
            ) : (
              options.map((opt, idx) => {
                const isSelected = opt.value === currentValue;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <button
                    key={`${opt.value}-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onPointerMove={(e) => {
                      if (e.pointerType === 'mouse' && highlightedIndex !== idx) {
                        setHighlightedIndex(idx);
                      }
                    }}
                    onClick={() => selectOption(opt)}
                    className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors duration-100 disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm ${
                      isSelected
                        ? 'bg-[#204E72] text-white hover:bg-[#113B5B] dark:bg-[#B3CCE0] dark:text-[#111111] dark:hover:bg-[#D7E8F5]'
                        : isHighlighted
                        ? 'bg-[#EDF3F8] text-[#0A283F] dark:bg-[#2E2E2E] dark:text-[#FFFFFF]'
                        : 'text-[#0E324D] hover:bg-[#EDF3F8] dark:text-[#E5E5E5] dark:hover:bg-[#2E2E2E] dark:hover:text-[#FFFFFF]'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })
            )}
          </motion.div>
        )}
      </AnimatePresence>,
      document.body
    );

  return (
    <div className={`relative w-full ${containerClassName}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        onClick={toggleOpen}
        className={`relative flex w-full items-center justify-between rounded-lg border text-left font-medium text-[#0A283F] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#204E72]/35 disabled:cursor-not-allowed disabled:opacity-55 dark:text-[#F5F5F5] dark:focus-visible:ring-[#B3CCE0]/40 ${
          open
            ? 'border-[#204E72] ring-2 ring-[#204E72]/15 dark:border-[#B3CCE0] dark:ring-[#B3CCE0]/20'
            : 'border-[#D9E2EA] hover:border-[#8DADC6] dark:border-[#3A3A3A] dark:hover:border-[#668DAC]'
        } ${heightClass} ${surfaceClass} ${className}`}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        <ChevronDown
          className={`pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#668DAC] transition-transform duration-150 dark:text-[#8DADC6] ${
            open ? 'rotate-180 text-[#204E72] dark:text-[#B3CCE0]' : ''
          }`}
          aria-hidden="true"
        />
      </button>
      {menuPortal}
    </div>
  );
}
