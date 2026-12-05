import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Info, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { TEST_EXPLANATIONS, TestExplanationKey } from '../lib/testExplanations';

interface TestInfoPopoverProps {
  testKey: TestExplanationKey;
  /** Optional live metric context or formula readout shown in the footer */
  formulaHint?: string;
  /** Optional custom title override */
  titleOverride?: string;
}

interface PopoverCoords {
  top?: number;
  bottom?: number;
  left: number;
  placement: 'top' | 'bottom';
}

export const TestInfoPopover: React.FC<TestInfoPopoverProps> = ({
  testKey,
  formulaHint,
  titleOverride,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const info = TEST_EXPLANATIONS[testKey];
  const isOpen = isPinned || isHovered;
  const displayTitle = titleOverride || info.title;

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const computeCoords = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const popWidth = Math.min(368, window.innerWidth - 24);
    const estHeight = 330;
    const gap = 10;

    // Prefer opening below unless insufficient space below and more room above
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const placement: 'top' | 'bottom' =
      spaceBelow < estHeight && spaceAbove > spaceBelow ? 'top' : 'bottom';

    // Center horizontally over the trigger, clamped inside viewport margins
    const idealLeft = rect.left + rect.width / 2 - popWidth / 2;
    const clampedLeft = Math.max(12, Math.min(window.innerWidth - popWidth - 12, idealLeft));

    if (placement === 'bottom') {
      setCoords({
        top: Math.max(12, rect.bottom + gap),
        left: clampedLeft,
        placement,
      });
    } else {
      setCoords({
        bottom: Math.max(12, window.innerHeight - rect.top + gap),
        left: clampedLeft,
        placement,
      });
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    computeCoords();

    const handleReposition = () => computeCoords();
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);
    return () => {
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
    };
  }, [isOpen, computeCoords]);

  // Close on Escape or outside click when pinned
  useEffect(() => {
    if (!isPinned) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPinned(false);
        setIsHovered(false);
        triggerRef.current?.focus();
      }
    };

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setIsPinned(false);
      setIsHovered(false);
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isPinned]);

  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  const handleMouseEnter = () => {
    clearCloseTimer();
    computeCoords();
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setIsHovered(false);
    }, 150);
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    clearCloseTimer();
    if (isPinned) {
      setIsPinned(false);
      setIsHovered(false);
    } else {
      computeCoords();
      setIsPinned(true);
    }
  };

  return (
    <span className="inline-flex items-center align-middle">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        aria-label={`Explain ${displayTitle}, human bias, and decision-making impact`}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className={`inline-flex items-center justify-center w-6 h-6 rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 shrink-0 ${
          isOpen
            ? 'text-purple-200 bg-purple-500/25'
            : 'text-slate-400 hover:text-purple-300 hover:bg-purple-500/15'
        }`}
      >
        <Info className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isOpen && coords && (
              <motion.div
                ref={popoverRef}
                role="dialog"
                aria-label={`${displayTitle} explanation`}
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
                initial={{
                  opacity: 0,
                  y: coords.placement === 'bottom' ? -4 : 4,
                  scale: 0.98,
                }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  y: coords.placement === 'bottom' ? -4 : 4,
                  scale: 0.98,
                }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  bottom: coords.bottom,
                  left: coords.left,
                  width: Math.min(368, window.innerWidth - 24),
                  zIndex: 9999,
                }}
                className="bg-slate-950/96 backdrop-blur-xl rounded-2xl border border-purple-400/30 shadow-[0_20px_50px_rgba(2,6,23,0.85)] p-4 text-left max-h-[78vh] overflow-y-auto"
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
                  <div className="space-y-0.5">
                    <h5 className="font-display font-semibold text-sm text-slate-100 leading-snug">
                      {displayTitle}
                    </h5>
                    <p className="text-[11px] font-mono text-purple-300/90">
                      {info.biasName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPinned(false);
                      setIsHovered(false);
                    }}
                    aria-label="Close explanation"
                    className="w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-100 hover:bg-white/10 transition-colors shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Structured 3-Part Explanation */}
                <div className="space-y-3 pt-3 text-xs leading-relaxed">
                  <div>
                    <div className="text-[11px] font-semibold text-indigo-300 mb-0.5">
                      About the Test
                    </div>
                    <p className="text-slate-300">{info.aboutTest}</p>
                  </div>

                  <div>
                    <div className="text-[11px] font-semibold text-amber-300 mb-0.5">
                      The Human Bias
                    </div>
                    <p className="text-slate-300">{info.humanBias}</p>
                  </div>

                  <div>
                    <div className="text-[11px] font-semibold text-teal-300 mb-0.5">
                      Impact on Decision Making
                    </div>
                    <p className="text-slate-300">{info.decisionImpact}</p>
                  </div>
                </div>

                {/* Live Formula / Reading Footer */}
                {formulaHint && (
                  <div className="mt-3 pt-2.5 border-t border-white/10 text-[11px] font-mono text-slate-400 tabular-nums">
                    {formulaHint}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </span>
  );
};
