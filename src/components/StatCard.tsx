import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Info, X } from 'lucide-react';

interface StatCardProps {
  title: string;
  description: string;
  detailedExplanation?: string;
  formulaHint?: string;
  value: string | number;
  expected?: string | number;
  statusLabel?: string;
  statusTone?: 'normal' | 'caution' | 'bias';
  valueColor: string;
  delay?: number;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  description,
  detailedExplanation,
  formulaHint,
  value,
  expected,
  statusLabel,
  statusTone = 'normal',
  valueColor,
  delay = 0,
}) => {
  const [showInfo, setShowInfo] = useState(false);

  const toneText =
    statusTone === 'bias'
      ? 'text-rose-300'
      : statusTone === 'caution'
        ? 'text-amber-300'
        : 'text-emerald-300/90';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay }}
      className="bg-slate-900/45 backdrop-blur-md p-6 rounded-3xl border border-white/10 hover:border-purple-400/25 transition-colors relative flex flex-col justify-between min-h-[168px]"
    >
      {/* Explicit Info Toggle Button */}
      {detailedExplanation && (
        <button
          type="button"
          onClick={() => setShowInfo((prev) => !prev)}
          aria-expanded={showInfo}
          aria-label={`More context about ${title}`}
          title={`Explain ${title}`}
          className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-purple-300 hover:bg-purple-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 transition-colors z-30"
        >
          {showInfo ? <X className="w-4 h-4" /> : <Info className="w-4 h-4" />}
        </button>
      )}

      {/* Rich Contextual Explanation Overlay */}
      <AnimatePresence>
        {showInfo && detailedExplanation && (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 z-20 p-5 pr-12 bg-slate-950/95 backdrop-blur-xl rounded-3xl border border-purple-500/35 flex flex-col justify-between overflow-y-auto"
          >
            <div>
              <h5 className="font-display font-semibold text-sm text-purple-200 mb-1.5">{title}</h5>
              <p className="text-xs text-slate-300 leading-relaxed">{detailedExplanation}</p>
            </div>
            {formulaHint && (
              <p className="text-[11px] font-mono text-slate-400 mt-3 pt-2 border-t border-white/10">
                {formulaHint}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div>
        <h4 className="font-display font-medium text-slate-100 mb-1 pr-8">{title}</h4>
        <p className="text-xs text-slate-400 leading-relaxed pr-6">{description}</p>
      </div>

      <div className="mt-5 space-y-2">
        <div className="flex items-baseline gap-3">
          <div className={`text-3xl font-mono font-semibold tabular-nums ${valueColor}`}>{value}</div>
          {expected !== undefined && (
            <div className="text-xs text-slate-400 font-mono tabular-nums">
              Exp: {expected}
            </div>
          )}
        </div>

        {statusLabel && (
          <div className={`text-xs font-mono tabular-nums ${toneText}`}>{statusLabel}</div>
        )}
      </div>
    </motion.div>
  );
};
