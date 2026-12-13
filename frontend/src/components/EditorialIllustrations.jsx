import React from "react";

/** Playful curly arrow doodle for subtle corner accents. */
export function CurlyArrowDoodle() {
  return (
    <svg width="36" height="32" viewBox="0 0 36 32" fill="none" aria-hidden="true">
      <path
        d="M4 24 C10 28, 21 26, 23 16 C24 9, 17 8, 16 14 C15 20, 26 22, 31 10"
        stroke="#1E293B"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M27 12 L31.5 9 L33 14.5"
        stroke="#1E293B"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 6-ray hand-drawn sparkle doodle for subtle card accents. */
export function SparkleDoodle({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <line x1="14" y1="2" x2="14" y2="8" stroke="#334155" strokeWidth="1.9" strokeLinecap="round" />
      <line x1="14" y1="20" x2="14" y2="26" stroke="#334155" strokeWidth="1.9" strokeLinecap="round" />
      <line x1="2" y1="14" x2="8" y2="14" stroke="#334155" strokeWidth="1.9" strokeLinecap="round" />
      <line x1="20" y1="14" x2="26" y2="14" stroke="#334155" strokeWidth="1.9" strokeLinecap="round" />
      <line x1="5.5" y1="5.5" x2="9.5" y2="9.5" stroke="#334155" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="18.5" y1="18.5" x2="22.5" y2="22.5" stroke="#334155" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="22.5" y1="5.5" x2="18.5" y2="9.5" stroke="#334155" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="9.5" y1="18.5" x2="5.5" y2="22.5" stroke="#334155" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** Hand-drawn squiggle + arrow for the sidebar callout card. */
export function SidebarSquiggleDoodle() {
  return (
    <svg width="100%" height="26" viewBox="0 0 170 26" fill="none" aria-hidden="true">
      <path
        d="M8 20 C14 10, 20 22, 27 12 C33 4, 38 19, 46 14"
        stroke="#0F172A"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M138 20 L156 10 M149 9 L157 9.5 L155 17"
        stroke="#0F172A"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
