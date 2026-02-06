
import React from 'react';
import { BundleStatus } from '../types';

interface StatusBadgeProps {
  status: BundleStatus;
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const getColors = () => {
    switch (status) {
      case BundleStatus.YARD: return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      case BundleStatus.LOADING: return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case BundleStatus.SHIPPED: return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case BundleStatus.MISSING: return 'bg-red-500/10 text-red-400 border-red-500/20';
      default: return 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20';
    }
  };

  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${getColors()}`}>
      {status}
    </span>
  );
};

export default StatusBadge;
