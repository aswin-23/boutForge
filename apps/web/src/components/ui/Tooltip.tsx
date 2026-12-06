"use client";

import { useRef, useState, type ReactElement } from "react";

const EDGE_GAP = 8;

export function Tooltip({
  label,
  children,
}: {
  label: string;
  children: ReactElement;
}) {
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const [shift, setShift] = useState(0);

  // The bubble is centred on its trigger; nudge it back inside the viewport
  // when the trigger sits near the left or right edge.
  function keepInViewport() {
    const bubble = bubbleRef.current;
    if (!bubble) return;
    const rect = bubble.getBoundingClientRect();
    const centredLeft = rect.left - shift;
    const centredRight = rect.right - shift;
    const maxRight = window.innerWidth - EDGE_GAP;
    let next = 0;
    if (centredLeft < EDGE_GAP) next = EDGE_GAP - centredLeft;
    else if (centredRight > maxRight) next = maxRight - centredRight;
    if (next !== shift) setShift(next);
  }

  return (
    <span
      className="tooltip-wrap inline-flex"
      onMouseEnter={keepInViewport}
      onFocus={keepInViewport}
    >
      {children}
      <span
        ref={bubbleRef}
        role="tooltip"
        className="tooltip-bubble"
        style={shift ? { marginLeft: shift } : undefined}
      >
        {label}
      </span>
    </span>
  );
}
