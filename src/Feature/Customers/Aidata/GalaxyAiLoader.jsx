import React from 'react';

export const GalaxyAiIcon = ({ size = 104, animated = true }) => (
  <div
    className="relative inline-flex items-center justify-center select-none shrink-0"
    style={{ width: size, height: size }}
  >
    {/* Soft ambient Samsung-style AI glow */}
    {animated && (
      <div
        className="absolute inset-2 rounded-full blur-xl pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 45% 45%, rgba(56,189,248,0.45) 0%, rgba(37,99,235,0.3) 50%, rgba(16,185,129,0.25) 85%, transparent 100%)',
          animation: 'galaxyAura 2.8s ease-in-out infinite',
        }}
      />
    )}

    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="relative z-10 overflow-visible"
    >
      <defs>
        <linearGradient id="galaxyMainGrad" x1="20%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#1d4ed8" />
          <stop offset="55%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>

        <linearGradient id="galaxyTealGrad" x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#2563eb" />
          <stop offset="55%" stopColor="#0ea5e9" />
          <stop offset="100%" stopColor="#10b981" />
        </linearGradient>

        <linearGradient id="galaxySmallTeal" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#10b981" />
        </linearGradient>

        {/* Crescent cutout on the left medium star */}
        <mask id="galaxyLeftStarMask">
          <rect x="0" y="0" width="120" height="120" fill="white" />
          <path
            d="M73 25 C75 45, 81 51, 101 53 C81 55, 75 61, 73 81 C71 61, 65 55, 45 53 C65 51, 71 45, 73 25 Z"
            fill="black"
            stroke="black"
            strokeWidth="7"
            strokeLinejoin="round"
          />
        </mask>
      </defs>

      {/* 1. Top-left small teal star */}
      <g
        style={
          animated
            ? {
                transformOrigin: '38px 25px',
                animation: 'galaxyTwinkle 2.2s ease-in-out infinite 0.1s',
              }
            : undefined
        }
      >
        <path
          d="M38 12 C39.6 20.8, 42.2 23.4, 51 25 C42.2 26.6, 39.6 29.2, 38 38 C36.4 29.2, 33.8 26.6, 25 25 C33.8 23.4, 36.4 20.8, 38 12 Z"
          fill="url(#galaxySmallTeal)"
          stroke="url(#galaxySmallTeal)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </g>

      {/* 2. Left medium blue-to-teal star with crescent cutout */}
      <g
        mask="url(#galaxyLeftStarMask)"
        style={
          animated
            ? {
                transformOrigin: '37px 66px',
                animation: 'galaxyFloat 2.6s ease-in-out infinite 0.35s',
              }
            : undefined
        }
      >
        <path
          d="M37 42 C39.5 58, 45 63.5, 61 66 C45 68.5, 39.5 74, 37 90 C34.5 74, 29 68.5, 13 66 C29 63.5, 34.5 58, 37 42 Z"
          fill="url(#galaxyTealGrad)"
          stroke="url(#galaxyTealGrad)"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      </g>

      {/* 3. Main large right-center blue star */}
      <g
        style={
          animated
            ? {
                transformOrigin: '73px 55px',
                animation: 'galaxyPulse 2.4s ease-in-out infinite',
              }
            : undefined
        }
      >
        <path
          d="M73 25 C75.5 46, 82 52.5, 103 55 C82 57.5, 75.5 64, 73 85 C70.5 64, 64 57.5, 43 55 C64 52.5, 70.5 46, 73 25 Z"
          fill="url(#galaxyMainGrad)"
          stroke="url(#galaxyMainGrad)"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
      </g>

      {/* 4. Bottom-right small blue star */}
      <g
        style={
          animated
            ? {
                transformOrigin: '96px 91px',
                animation: 'galaxyTwinkle 2.2s ease-in-out infinite 0.8s',
              }
            : undefined
        }
      >
        <path
          d="M96 79 C97.4 87, 100 89.6, 108 91 C100 92.4, 97.4 95, 96 103 C94.6 95, 92 92.4, 84 91 C92 89.6, 94.6 87, 96 79 Z"
          fill="url(#galaxyMainGrad)"
          stroke="url(#galaxyMainGrad)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  </div>
);

export const GalaxyAiLoader = ({ fileName }) => (
  <div className="w-full py-12 px-4 flex flex-col items-center justify-center text-center gap-4">
    <style>{`
      @keyframes galaxyPulse {
        0%, 100% { transform: scale(1) rotate(0deg); }
        50% { transform: scale(1.08) rotate(3deg); }
      }
      @keyframes galaxyFloat {
        0%, 100% { transform: translateY(0px) scale(1); }
        50% { transform: translateY(-3px) scale(1.05); }
      }
      @keyframes galaxyTwinkle {
        0%, 100% { transform: scale(0.86) rotate(0deg); opacity: 0.72; }
        50% { transform: scale(1.16) rotate(12deg); opacity: 1; }
      }
      @keyframes galaxyAura {
        0%, 100% { transform: scale(0.92); opacity: 0.55; }
        50% { transform: scale(1.12); opacity: 0.85; }
      }
      @keyframes galaxyShimmerBar {
        0% { transform: translateX(-60%); }
        50% { transform: translateX(120%); }
        100% { transform: translateX(-60%); }
      }
    `}</style>

    <GalaxyAiIcon size={108} animated />

    <div className="w-full flex flex-col items-center gap-2 text-center">
      <p
        className="text-lg font-bold bg-clip-text text-transparent"
        style={{
          backgroundImage: 'linear-gradient(90deg, #1d4ed8, #0ea5e9, #10b981)',
        }}
      >
        Analyzing with AI...
      </p>

      {fileName && (
        <span className="inline-flex items-center px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100 text-xs font-semibold">
          {fileName}
        </span>
      )}

      <p
        className="text-xs text-gray-500 leading-relaxed text-center"
        style={{ width: '100%', maxWidth: '420px', textAlign: 'center' }}
      >
        Extracting customers, orders, payment history &amp; renewal cycles.
      </p>
    </div>

    {/* Sleek Galaxy AI shimmer progress bar */}
    <div className="w-64 h-1.5 rounded-full bg-gray-100 overflow-hidden mx-auto">
      <div
        className="h-full w-1/2 rounded-full"
        style={{
          background: 'linear-gradient(90deg, #2563eb, #0ea5e9, #10b981)',
          animation: 'galaxyShimmerBar 1.8s ease-in-out infinite',
        }}
      />
    </div>
  </div>
);

export default GalaxyAiLoader;
