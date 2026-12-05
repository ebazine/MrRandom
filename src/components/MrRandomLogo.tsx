import React from 'react';
import { motion } from 'motion/react';

interface MrRandomLogoProps {
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
  className?: string;
}

/**
 * Bespoke emblem for "Mr. Random":
 * A dapper, enigmatic silhouette combining a classic tilted top hat,
 * a luminous probability monocle (with a subtle die-pip iris & chain),
 * and a mischievous curled mustache inside a subtle astrological probability ring.
 */
export const MrRandomLogo: React.FC<MrRandomLogoProps> = ({
  size = 'lg',
  animated = false,
  className = '',
}) => {
  const dimensions = {
    sm: 'w-10 h-10',
    md: 'w-16 h-16',
    lg: 'w-24 h-24',
  }[size];

  return (
    <div className={`relative inline-flex items-center justify-center select-none ${dimensions} ${className}`}>
      {/* Ambient aura matching the mystic indigo/purple theme */}
      <div
        className="absolute inset-0 rounded-full bg-gradient-to-tr from-purple-600/25 via-indigo-500/20 to-teal-400/20 blur-xl pointer-events-none"
        aria-hidden="true"
      />

      <svg
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full relative z-10 overflow-visible"
        role="img"
        aria-label="Mr. Random emblem"
      >
        <defs>
          <linearGradient id="mrHatGrad" x1="28" y1="12" x2="92" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E9D5FF" />
            <stop offset="50%" stopColor="#A855F7" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
          <linearGradient id="mrBandGrad" x1="34" y1="40" x2="86" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2DD4BF" />
            <stop offset="100%" stopColor="#818CF8" />
          </linearGradient>
          <linearGradient id="mrRingGrad" x1="8" y1="8" x2="112" y2="112" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#A855F7" stopOpacity="0.6" />
            <stop offset="50%" stopColor="#6366F1" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.6" />
          </linearGradient>
          <radialGradient id="mrGlassGrad" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.08" />
          </radialGradient>
        </defs>

        {/* Outer calibration medallion */}
        <circle
          cx="60"
          cy="60"
          r="54"
          fill="#0B0F1F"
          fillOpacity="0.72"
          stroke="url(#mrRingGrad)"
          strokeWidth="1.5"
        />

        {/* Subtle probability tick marks around medallion */}
        <motion.g
          animate={animated ? { rotate: 360 } : undefined}
          transition={animated ? { duration: 18, repeat: Infinity, ease: 'linear' } : undefined}
          style={{ originX: '60px', originY: '60px' }}
          opacity="0.55"
        >
          <circle
            cx="60"
            cy="60"
            r="49"
            stroke="#818CF8"
            strokeOpacity="0.3"
            strokeWidth="1"
            strokeDasharray="2 7"
          />
          {/* Tiny cardinal diamond pips */}
          <rect x="58.5" y="9" width="3" height="3" rx="0.5" transform="rotate(45 60 10.5)" fill="#2DD4BF" />
          <rect x="58.5" y="108" width="3" height="3" rx="0.5" transform="rotate(45 60 109.5)" fill="#A855F7" />
          <rect x="9" y="58.5" width="3" height="3" rx="0.5" transform="rotate(45 10.5 60)" fill="#818CF8" />
          <rect x="108" y="58.5" width="3" height="3" rx="0.5" transform="rotate(45 109.5 60)" fill="#818CF8" />
        </motion.g>

        {/* Mr. Random's Dapper Top Hat (slightly rakish tilt) */}
        <g transform="rotate(-5 60 44)">
          {/* Hat Crown */}
          <path
            d="M40 46L44 19C44.5 16.5 47 15 50 15H70C73 15 75.5 16.5 76 19L80 46H40Z"
            fill="#14182E"
            stroke="url(#mrHatGrad)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Subtle silk sheen line on crown */}
          <path
            d="M48 20L46 39"
            stroke="#E9D5FF"
            strokeOpacity="0.35"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Ribbon Band with tiny die pip accent */}
          <path
            d="M40.8 40.5H79.2L80 46H40L40.8 40.5Z"
            fill="url(#mrBandGrad)"
          />
          {/* Hat Brim */}
          <path
            d="M27 48.5C38 45.5 82 45.5 93 48.5C94.5 48.9 94.5 51.1 93 51.5C82 49.3 38 49.3 27 51.5C25.5 51.1 25.5 48.9 27 48.5Z"
            fill="url(#mrHatGrad)"
          />
        </g>

        {/* Left Eye: Enigmatic curved wink / sly brow + glowing dot */}
        <path
          d="M36 62.5C39.5 59.5 45.5 59.5 49 62.5"
          stroke="#CBD5E1"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="42.5" cy="67" r="2.6" fill="#C084FC" />

        {/* Right Eye: The Probability Monocle (framed like a lucky die face / lens) */}
        <g>
          {/* Monocle chain draping neatly */}
          <path
            d="M84 73C86.5 81 84 89 79 94"
            stroke="#818CF8"
            strokeOpacity="0.65"
            strokeWidth="1.4"
            strokeDasharray="2 2.2"
            strokeLinecap="round"
          />
          {/* Outer monocle rim */}
          <circle
            cx="74"
            cy="67"
            r="11.5"
            fill="url(#mrGlassGrad)"
            stroke="#2DD4BF"
            strokeWidth="2.2"
          />
          {/* Subtle inner square bevel (nod to a die face inside the monocle) */}
          <rect
            x="66.8"
            y="59.8"
            width="14.4"
            height="14.4"
            rx="3.2"
            stroke="#E9D5FF"
            strokeOpacity="0.35"
            strokeWidth="1"
          />
          {/* Die 5-pip constellation inside the monocle */}
          <motion.g
            animate={animated ? { opacity: [0.55, 1, 0.55] } : undefined}
            transition={animated ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' } : undefined}
          >
            <circle cx="70.5" cy="63.5" r="1.45" fill="#2DD4BF" />
            <circle cx="77.5" cy="63.5" r="1.45" fill="#2DD4BF" />
            <circle cx="74" cy="67" r="1.7" fill="#F8FAFC" />
            <circle cx="70.5" cy="70.5" r="1.45" fill="#2DD4BF" />
            <circle cx="77.5" cy="70.5" r="1.45" fill="#2DD4BF" />
          </motion.g>
        </g>

        {/* Signature Curled Mustache (forms a subtle wave / distribution curve!) */}
        <path
          d="M60 83.5C56 79.5 49.5 79.5 44.5 83.2C40.5 86.2 35.5 86.2 33 83.2C31.8 81.8 32.5 79.5 34.5 79.8C36.2 80 36.8 81.8 38.8 81.8C41.8 81.8 45.2 76.2 52 76.8C55.8 77.1 58.6 79.2 60 80.8C61.4 79.2 64.2 77.1 68 76.8C74.8 76.2 78.2 81.8 81.2 81.8C83.2 81.8 83.8 80 85.5 79.8C87.5 79.5 88.2 81.8 87 83.2C84.5 86.2 79.5 86.2 75.5 83.2C70.5 79.5 64 79.5 60 83.5Z"
          fill="url(#mrHatGrad)"
        />

        {/* Subtle goatee / question-dot chin accent */}
        <path
          d="M56.5 91.5C58.8 93.3 61.2 93.3 63.5 91.5"
          stroke="#94A3B8"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
