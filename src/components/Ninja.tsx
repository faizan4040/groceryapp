import React from 'react'

export type NinjaPose = 'idle' | 'victory' | 'wave'

type Props = {
  pose?: NinjaPose
  className?: string
}

/** Small decorative ninja mascot drawn in SVG. */
export default function Ninja({ pose = 'idle', className = '' }: Props) {
  // arm paths per pose (left arm, right arm)
  const arms: Record<NinjaPose, [string, string]> = {
    idle: ['M38 70 Q28 82 32 94', 'M82 70 Q92 82 88 94'],
    victory: ['M38 68 Q24 52 26 36', 'M82 68 Q96 52 94 36'],
    wave: ['M38 70 Q28 82 32 94', 'M82 68 Q98 56 96 40'],
  }
  const [leftArm, rightArm] = arms[pose]
  const fistL = pose === 'victory' ? [26, 34] : [32, 96]
  const fistR = pose === 'idle' ? [88, 96] : pose === 'victory' ? [94, 34] : [96, 38]

  return (
    <svg viewBox="0 0 120 140" className={`h-auto w-full ${className}`} role="img" aria-label="Ninja mascot">
      {/* shadow */}
      <ellipse cx="60" cy="134" rx="30" ry="5" fill="rgba(0,0,0,0.25)" />

      {/* legs */}
      <path d="M50 108 L46 130" stroke="#1f1f2e" strokeWidth="10" strokeLinecap="round" />
      <path d="M70 108 L74 130" stroke="#1f1f2e" strokeWidth="10" strokeLinecap="round" />

      {/* arms */}
      <path d={leftArm} stroke="#1f1f2e" strokeWidth="9" strokeLinecap="round" fill="none" />
      <path d={rightArm} stroke="#1f1f2e" strokeWidth="9" strokeLinecap="round" fill="none" />
      <circle cx={fistL[0]} cy={fistL[1]} r="6" fill="#2b2b3d" />
      <circle cx={fistR[0]} cy={fistR[1]} r="6" fill="#2b2b3d" />

      {/* body */}
      <rect x="36" y="62" width="48" height="52" rx="18" fill="#2b2b3d" />
      <rect x="36" y="88" width="48" height="7" fill="#e63946" />

      {/* head */}
      <circle cx="60" cy="40" r="28" fill="#2b2b3d" />
      {/* headband tails */}
      <path d="M86 32 Q100 26 108 34" stroke="#e63946" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M86 36 Q98 40 104 50" stroke="#e63946" strokeWidth="5" strokeLinecap="round" fill="none" />
      {/* headband */}
      <rect x="32" y="26" width="56" height="8" rx="3" fill="#e63946" />
      {/* eye slit */}
      <rect x="38" y="38" width="44" height="14" rx="7" fill="#f4d3b5" />
      {pose === 'victory' ? (
        <>
          <path d="M45 46 Q49 41 53 46" stroke="#1f1f2e" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <path d="M67 46 Q71 41 75 46" stroke="#1f1f2e" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="49" cy="45" r="3" fill="#1f1f2e" />
          <circle cx="71" cy="45" r="3" fill="#1f1f2e" />
        </>
      )}
    </svg>
  )
}
