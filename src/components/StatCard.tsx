import React from 'react';
import { motion } from 'motion/react';
import { TestExplanationKey } from '../lib/testExplanations';
import { TestInfoPopover } from './TestInfoPopover';

interface StatCardProps {
  title: string;
  description: string;
  testKey: TestExplanationKey;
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
  testKey,
  formulaHint,
  value,
  expected,
  statusLabel,
  statusTone = 'normal',
  valueColor,
  delay = 0,
}) => {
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
      className="bg-slate-900/45 backdrop-blur-md p-6 rounded-3xl border border-white/10 hover:border-purple-400/25 transition-colors relative flex flex-col justify-between min-h-[168px] h-full"
    >
      <div>
        <h4 className="font-display font-medium text-slate-100 mb-1 flex items-center gap-1.5 flex-wrap">
          <span>{title}</span>
          <TestInfoPopover
            testKey={testKey}
            titleOverride={title}
            formulaHint={formulaHint}
          />
        </h4>
        <p className="text-xs text-slate-400 leading-relaxed">{description}</p>
      </div>

      <div className="mt-5 space-y-2">
        <div className="flex items-baseline gap-3">
          <div className={`text-3xl font-mono font-semibold tabular-nums ${valueColor}`}>
            {value}
          </div>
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
