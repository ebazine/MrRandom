import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Info } from 'lucide-react';

interface StatCardProps {
  title: string;
  description: string;
  detailedExplanation?: string;
  value: string | number;
  expected: string | number;
  valueColor: string;
  delay?: number;
}

export const StatCard: React.FC<StatCardProps> = ({ title, description, detailedExplanation, value, expected, valueColor, delay = 0 }) => {
  const [showTooltip, setShowTooltip] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className="bg-slate-900/40 backdrop-blur-md p-6 rounded-[1.5rem] border border-white/10 hover:bg-slate-800/60 transition-colors group relative"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
      onTouchStart={() => setShowTooltip(!showTooltip)}
    >
      <div className="absolute top-0 right-0 p-5">
        <Info className="w-4 h-4 text-slate-500 group-hover:text-purple-400 transition-colors" />
      </div>

      <AnimatePresence>
        {showTooltip && detailedExplanation && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            className="absolute inset-0 z-20 p-6 bg-slate-900/95 backdrop-blur-xl rounded-[1.5rem] border border-purple-500/30 flex flex-col justify-center"
          >
            <h5 className="font-display font-medium text-slate-200 mb-2">{title}</h5>
            <p className="text-xs text-slate-300 leading-relaxed overflow-y-auto">
              {detailedExplanation}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <h4 className="font-display font-medium text-slate-200 mb-1 flex items-center pr-6">{title}</h4>
      <p className="text-xs text-slate-400 mb-4 h-8 flex items-start leading-relaxed pr-6">{description}</p>
      <div className="flex items-end gap-3 mt-auto relative z-10">
        <div className={`text-3xl font-mono font-medium ${valueColor}`}>{value}</div>
        {expected !== undefined && (
          <div className="text-xs text-slate-500 mb-1 font-medium font-mono">Avg: {expected}</div>
        )}
      </div>
    </motion.div>
  );
};

