import React, { useState, useEffect, useMemo } from 'react';
import { MOVIES } from '../catalog_store/catalog';
import { shuffleItems } from '../engine/recommendationEngine';
import CineMindLogo from './CineMindLogo';

interface IntroSplashPortalProps {
  onEnter: () => void;
}

export default function IntroSplashPortal({ onEnter }: IntroSplashPortalProps) {
  const [isExiting, setIsExiting] = useState(false);
  const [steer, setSteer] = useState({ x: 0, y: 0 });

  const handleDismiss = () => {
    if (isExiting) return;
    setIsExiting(true);
    setTimeout(() => {
      onEnter();
    }, 480);
  };

  // Auto-warp into the website after ~4.2 seconds
  useEffect(() => {
    const timer = setTimeout(() => {
      handleDismiss();
    }, 4200);
    return () => clearTimeout(timer);
  }, []);

  // Pick 34 fresh randomized high-rated movie posters (20 for Hyperspace Tunnel + 14 for 3D IMAX Cylinder)
  const { warpNodes, cylinderMovies } = useMemo(() => {
    const pool = MOVIES.filter(m => m.poster && (m.rating ?? 0) >= 7.0);
    const shuffled = shuffleItems(pool);

    const outerSlice = shuffled.slice(0, 20);
    const innerSlice = shuffled.slice(20, 34);

    const nodes = outerSlice.map((movie, idx) => {
      const angle = (idx / outerSlice.length) * Math.PI * 6 + (idx % 3) * 0.4;
      const radiusX = 320 + (idx % 4) * 110;
      const radiusY = 190 + ((idx + 1) % 3) * 95;
      return {
        movie,
        wx: `${Math.round(Math.cos(angle) * radiusX)}px`,
        wy: `${Math.round(Math.sin(angle) * radiusY)}px`,
        wr: `${Math.round(((idx % 5) - 2) * 5)}deg`,
        delay: `${-((idx / outerSlice.length) * 3.2).toFixed(2)}s`,
        accent: idx % 2 === 0 ? '#00D1B2' : '#E75A3C'
      };
    });

    return { warpNodes: nodes, cylinderMovies: innerSlice };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    const ny = (e.clientY / window.innerHeight - 0.5) * 2;
    setSteer({ x: nx, y: ny });
  };

  return (
    <div
      onClick={handleDismiss}
      onPointerDown={handleDismiss}
      onPointerMove={handlePointerMove}
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#030407] cursor-pointer transition-all duration-500 select-none ${
        isExiting ? 'opacity-0 scale-[1.15] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      title="Tap anywhere to enter"
    >
      {/* Electric Coral + Teal Core Glow & Volumetric Projector Haze */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[820px] h-[820px] rounded-full bg-[radial-gradient(circle,rgba(0,209,178,0.24)_0%,rgba(231,90,60,0.16)_42%,transparent_72%)] blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1100px] h-[2px] bg-gradient-to-r from-transparent via-[#00D1B2]/35 to-transparent blur-sm pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[680px] h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />

      {/* OUTER LAYER (INT 1): 3D Hyperspace Movie Poster Tunnel */}
      <div
        className="absolute inset-0 flex items-center justify-center pointer-events-none transition-transform duration-200 ease-out"
        style={{
          perspective: '850px',
          transformStyle: 'preserve-3d',
          transform: `rotateX(${-steer.y * 7}deg) rotateY(${steer.x * 9}deg)`
        }}
      >
        {warpNodes.map(({ movie, wx, wy, wr, delay, accent }) => (
          <div
            key={`warp-${movie.id}`}
            className="absolute animate-warp-card"
            style={
              {
                '--wx': wx,
                '--wy': wy,
                '--wr': wr,
                animationDelay: delay
              } as React.CSSProperties
            }
          >
            <div
              className="relative w-24 sm:w-32 aspect-[2/3] rounded-2xl overflow-hidden bg-slate-950 opacity-85 ring-1 ring-inset ring-white/20"
              style={{
                border: `1.5px solid ${accent}66`,
                boxShadow: `0 0 28px ${accent}33, 0 22px 48px rgba(0,0,0,0.92), inset 0 1px 0 rgba(255,255,255,0.25)`
              }}
            >
              <img src={movie.poster} alt={movie.title} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-br from-white/20 via-transparent to-black/60 pointer-events-none" />
            </div>
          </div>
        ))}
      </div>

      {/* INNER LAYER (INT 2): 3D IMAX 360° Rotating Cinema Cylinder */}
      <div
        className="absolute inset-0 flex items-center justify-center pointer-events-none transition-transform duration-200 ease-out"
        style={{
          perspective: '1350px',
          transform: `rotateX(${-steer.y * 8}deg) rotateY(${steer.x * 10}deg)`
        }}
      >
        <div className="relative w-32 sm:w-40 h-48 sm:h-60 -translate-y-4 animate-cylinder-spin">
          {cylinderMovies.map((movie, idx) => {
            const angle = (360 / cylinderMovies.length) * idx;
            return (
              <div
                key={`cyl-${movie.id}`}
                className="absolute inset-0 rounded-2xl overflow-hidden border border-white/30 ring-1 ring-inset ring-white/20 shadow-[0_0_32px_rgba(0,209,178,0.26),0_24px_50px_rgba(0,0,0,0.9)] bg-slate-950"
                style={{
                  transform: `rotateY(${angle}deg) translateZ(470px)`,
                  backfaceVisibility: 'visible'
                }}
              >
                <img src={movie.poster} alt={movie.title} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-br from-white/20 via-transparent to-black/75 pointer-events-none" />
              </div>
            );
          })}
        </div>
      </div>

      {/* Center Tunnel Spotlight Mask so CINE MIND Cuts Through Cleanly */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(3,4,7,0.88)_0%,rgba(3,4,7,0.32)_42%,rgba(3,4,7,0.92)_100%)] pointer-events-none" />

      {/* Centered "CINE MIND" Logo & Slam Reveal */}
      <div className="relative z-10 text-center pointer-events-none px-6 -translate-y-3 animate-title-slam flex flex-col items-center">
        <CineMindLogo size={68} className="mb-4 shadow-[0_0_40px_rgba(0,209,178,0.4)] rounded-2xl" />
        <div className="text-5xl sm:text-7xl lg:text-8xl font-extrabold uppercase text-white flex items-center justify-center font-brand">
          <span className="drop-shadow-[-3px_0_18px_rgba(231,90,60,0.65)]">CINE</span>
          <span className="relative ml-3 sm:ml-4 drop-shadow-[3px_0_18px_rgba(0,209,178,0.75)]">
            MIND
            <span className="animate-teal-sweep absolute -bottom-1.5 sm:-bottom-2 left-0 right-0 h-[4px] sm:h-[5px] bg-gradient-to-r from-[#00D1B2] via-white to-[#E75A3C] rounded-full shadow-[0_0_28px_#00D1B2]" />
          </span>
        </div>
      </div>

    </div>
  );
}
