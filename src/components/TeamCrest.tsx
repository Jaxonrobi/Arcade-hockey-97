import React from 'react';
import { Team } from '../types/hockey';

interface TeamCrestProps {
  team: Team;
  size?: number;
  className?: string;
}

export const TeamCrest: React.FC<TeamCrestProps> = ({ team, size = 40, className = '' }) => {
  const { primaryColor, secondaryColor, accentColor, tricode, crestStyle } = team;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label={`${team.city} ${team.name} crest`}
    >
      {crestStyle === 'shield' && (
        <>
          <path
            d="M10 10H54V31C54 44.5 32 56 32 56C32 56 10 44.5 10 31V10Z"
            fill={primaryColor}
            stroke={secondaryColor}
            strokeWidth="3.5"
          />
          <path d="M14 20H50" stroke={accentColor} strokeWidth="2" strokeOpacity="0.6" />
        </>
      )}

      {crestStyle === 'diamond' && (
        <>
          <path
            d="M32 6L58 32L32 58L6 32L32 6Z"
            fill={primaryColor}
            stroke={secondaryColor}
            strokeWidth="3.5"
          />
          <path
            d="M32 13L51 32L32 51L13 32L32 13Z"
            stroke={accentColor}
            strokeWidth="1.5"
            strokeOpacity="0.45"
          />
        </>
      )}

      {crestStyle === 'bolt' && (
        <>
          <circle cx="32" cy="32" r="25" fill={primaryColor} stroke={secondaryColor} strokeWidth="4" />
          <circle cx="32" cy="32" r="19" stroke={accentColor} strokeWidth="1.5" strokeOpacity="0.35" />
          <path d="M12 44L52 20" stroke={secondaryColor} strokeWidth="3" strokeOpacity="0.45" />
        </>
      )}

      {crestStyle === 'claw' && (
        <>
          <path
            d="M12 12L32 7L52 12V34C52 46 32 56 32 56C32 56 12 46 12 34V12Z"
            fill={primaryColor}
            stroke={accentColor}
            strokeWidth="3"
          />
          <path d="M14 42L50 22" stroke={secondaryColor} strokeWidth="5" strokeOpacity="0.7" />
        </>
      )}

      {crestStyle === 'crest' && (
        <>
          <path
            d="M9 14H55L50 38L32 56L14 38L9 14Z"
            fill={primaryColor}
            stroke={secondaryColor}
            strokeWidth="3.5"
          />
          <path d="M14 19H50" stroke={accentColor} strokeWidth="2.5" />
        </>
      )}

      {crestStyle === 'crown' && (
        <>
          <polygon
            points="32,7 55,20 49,49 32,57 15,49 9,20"
            fill={primaryColor}
            stroke={secondaryColor}
            strokeWidth="3.5"
          />
          <polygon
            points="32,13 48,22 44,44 32,50 20,44 16,22"
            stroke={accentColor}
            strokeWidth="1.5"
            strokeOpacity="0.5"
          />
        </>
      )}

      {crestStyle === 'star' && (
        <>
          <circle cx="32" cy="32" r="25" fill={primaryColor} stroke={secondaryColor} strokeWidth="4" />
          <line x1="7" y1="32" x2="57" y2="32" stroke={secondaryColor} strokeWidth="3" strokeOpacity="0.5" />
          <line x1="32" y1="7" x2="32" y2="57" stroke={secondaryColor} strokeWidth="3" strokeOpacity="0.5" />
        </>
      )}

      {crestStyle === 'wing' && (
        <>
          <path
            d="M8 18C18 10 46 10 56 18L50 42L32 56L14 42L8 18Z"
            fill={primaryColor}
            stroke={secondaryColor}
            strokeWidth="3.5"
          />
          <path d="M14 23C24 18 40 18 50 23" stroke={accentColor} strokeWidth="2" strokeOpacity="0.6" />
        </>
      )}

      <text
        x="32"
        y="37"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="14"
        fontWeight="800"
        fontFamily="Barlow Condensed, sans-serif"
        letterSpacing="0.06em"
      >
        {tricode}
      </text>
    </svg>
  );
};
