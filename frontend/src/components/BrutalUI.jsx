import React from 'react';

export const BrutalInput = ({ label, type = 'text', ...props }) => {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-[11px] font-black tracking-widest uppercase text-ink/70">
        [ {label} ]
      </label>
      <input
        type={type}
        className="w-full bg-transparent border-raw p-4 text-ink font-bold focus:bg-ink focus:text-canvas transition-none placeholder:text-ink/30 focus:placeholder:text-canvas/30"
        {...props}
      />
    </div>
  );
};

export const BrutalButton = ({ children, className = '', disabled, ...props }) => {
  return (
    <button
      disabled={disabled}
      className={`border-raw bg-canvas text-ink font-black uppercase tracking-widest flex items-center justify-center gap-4 hover:bg-ink hover:text-canvas disabled:opacity-50 disabled:hover:bg-canvas disabled:hover:text-ink transition-none active:translate-y-1 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};
