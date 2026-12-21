import type { CSSProperties } from 'react';

type NexusMascotArtProps = {
  className?: string;
};

const networkNodes = [
  { x: '-60px', y: '-36px', delay: '0ms', radius: 9 },
  { x: '-56px', y: '2px', delay: '18ms', radius: 11 },
  { x: '-49px', y: '44px', delay: '36ms', radius: 8 },
  { x: '-6px', y: '-48px', delay: '54ms', radius: 10 },
  { x: '2px', y: '37px', delay: '72ms', radius: 10 },
  { x: '52px', y: '-31px', delay: '90ms', radius: 9 },
  { x: '56px', y: '10px', delay: '108ms', radius: 11 },
  { x: '45px', y: '52px', delay: '126ms', radius: 13 },
] as const;

export default function NexusMascotArt({ className }: NexusMascotArtProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 120 120"
      focusable="false"
      aria-hidden="true"
    >
      <g className="hero-mascot-face">
        <circle cx="60" cy="60" r="54" fill="#08070b" />
        <circle
          cx="60"
          cy="60"
          r="53"
          fill="none"
          stroke="#30c0b7"
          strokeOpacity=".62"
          strokeWidth="2"
        />
        <g className="hero-mascot-eyes" fill="#fff">
          <ellipse cx="51" cy="46" rx="8" ry="13" />
          <g className="hero-mascot-right-eye">
            <ellipse className="hero-mascot-right-open" cx="77" cy="44" rx="7" ry="11" />
            <path
              className="hero-mascot-right-wink"
              d="M83 39L73 44L83 49"
              fill="none"
              stroke="#fff"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </g>
      </g>
      <g className="hero-mascot-network">
        <path
          className="hero-mascot-network-links"
          pathLength="1"
          strokeDasharray="1"
          strokeDashoffset="1"
          d="M0 24 54 12M0 24 62 97M4 62 54 12M4 62 62 97M11 104 54 12M11 104 62 97M54 12 112 29M54 12 116 70M54 12 105 112M62 97 112 29M62 97 116 70M62 97 105 112"
          fill="none"
          stroke="#30c0b7"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g className="hero-mascot-network-nodes">
          {networkNodes.map((node, index) => (
            <circle
              key={index}
              style={
                {
                  '--node-x': node.x,
                  '--node-y': node.y,
                  '--node-delay': node.delay,
                } as CSSProperties
              }
              cx="60"
              cy="60"
              r={node.radius}
            />
          ))}
        </g>
      </g>
    </svg>
  );
}
