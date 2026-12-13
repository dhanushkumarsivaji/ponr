import type { JSX } from 'react';

export type IllusKind = 'measure' | 'reason' | 'simulate' | 'verify';

/** Line-art on a grid, like a blueprint. Decorative only. */
export function Illus({ kind }: { kind: IllusKind }): JSX.Element {
  return (
    <div className="illus" aria-hidden="true">
      <svg viewBox="0 0 320 150" width="100%" height="100%" fill="none" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
        {kind === 'measure' ? (
          <g>
            <line x1="50" y1="112" x2="270" y2="112" className="il-line" />
            <g transform="rotate(26 170 112)"><rect x="120" y="42" width="50" height="70" className="il-line" /></g>
            <path d="M200 112 A30 30 0 0 0 194 94" className="il-acc" /><circle cx="170" cy="112" r="3" className="il-acc" />
            <line x1="170" y1="112" x2="170" y2="30" className="il-dash" />
          </g>
        ) : null}
        {kind === 'reason' ? (
          <g>
            <rect x="30" y="48" width="70" height="40" rx="6" className="il-line" /><rect x="125" y="48" width="70" height="40" rx="6" className="il-acc" /><rect x="220" y="48" width="70" height="40" rx="6" className="il-line" />
            <line x1="100" y1="68" x2="125" y2="68" className="il-line" /><line x1="195" y1="68" x2="220" y2="68" className="il-line" />
            <path d="M160 88 V118 H90" className="il-dash" />
          </g>
        ) : null}
        {kind === 'simulate' ? (
          <g>
            {[0, 1, 2, 3].map((i) => <g key={i} transform={`translate(${34 + i * 64} 46)`}><rect width="52" height="58" rx="5" className={i === 2 ? 'il-acc' : 'il-line'} /><g transform={`rotate(${10 + i * 20} 26 50)`}><rect x="14" y="22" width="20" height="28" className="il-line" /></g></g>)}
          </g>
        ) : null}
        {kind === 'verify' ? (
          <g>
            <path d="M160 28 L250 58 L160 88 L70 58 Z" className="il-line" /><path d="M70 76 L160 106 L250 76" className="il-acc" /><path d="M70 94 L160 124 L250 94" className="il-line" />
          </g>
        ) : null}
      </svg>
    </div>
  );
}
