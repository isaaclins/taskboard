'use client';

import React, { useEffect } from 'react';
import { motion, useSpring, useTransform } from 'framer-motion';
import { cn } from '../../lib/utils';

export interface AnimatedNumberProps {
  /** Numeric value to animate to */
  value: number;
  /** Number of decimal places (default: 0) */
  decimals?: number;
  /** Format as locale string (e.g. "1,250") */
  useGrouping?: boolean;
  /** Custom class name */
  className?: string;
}

// Single Digit Rolling Column
const DigitColumn: React.FC<{ digit: string }> = ({ digit }) => {
  const isNumber = !isNaN(parseInt(digit, 10));
  const numValue = isNumber ? parseInt(digit, 10) : 0;

  const spring = useSpring(numValue, {
    stiffness: 170,
    damping: 22,
    mass: 0.6,
  });

  const y = useTransform(spring, (current) => `-${current * 10}%`);

  useEffect(() => {
    spring.set(numValue);
  }, [spring, numValue]);

  if (!isNumber) {
    return <span className="inline-block">{digit}</span>;
  }

  return (
    <div className="inline-block relative overflow-hidden h-[1.15em] leading-[1.15em] w-[0.58em] text-center">
      <motion.div
        style={{ y }}
        className="flex flex-col select-none"
      >
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <div key={n} className="h-[1.15em] flex items-center justify-center">
            {n}
          </div>
        ))}
      </motion.div>
    </div>
  );
};

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  decimals = 0,
  useGrouping = true,
  className,
}) => {
  const formatNumber = (val: number): string => {
    const fixed = Math.abs(val).toFixed(decimals);
    const [intPart, decPart] = fixed.split('.');

    let formattedInt = intPart;
    if (useGrouping) {
      formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }

    const sign = val < 0 ? '-' : '';
    return decPart !== undefined ? `${sign}${formattedInt}.${decPart}` : `${sign}${formattedInt}`;
  };

  const formattedStr = formatNumber(value);
  const chars = formattedStr.split('');

  return (
    <span
      className={cn(
        'inline-flex items-baseline font-mono tracking-tight text-[#FAFAFA] select-none',
        className
      )}
      aria-label={formattedStr}
    >
      <span className="inline-flex items-baseline overflow-hidden">
        {chars.map((char, index) => (
          <DigitColumn
            key={`${index}-${char === ',' || char === '.' || char === '-' ? char : 'num'}`}
            digit={char}
          />
        ))}
      </span>
    </span>
  );
};
