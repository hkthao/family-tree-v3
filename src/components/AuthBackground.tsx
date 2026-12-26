/** Hình nền vẽ của các màn đăng nhập (bản vẽ `ONen`): mặt trời, chim, núi, đình, tre. Màu đi theo chủ đề. */
export function AuthBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden print:hidden"
    >
      <svg aria-hidden="true" viewBox="0 0 360 180" preserveAspectRatio="xMinYMin meet" className="absolute left-0 top-0 h-[180px] w-full">
      <circle cx="58" cy="66" r="34" fill="hsl(var(--primary))" opacity=".12"/>
      <g stroke="hsl(var(--muted-foreground))" strokeWidth="2" fill="none" opacity=".35">
      <path d="M262 92q8 -8 14 0q6 -8 14 0M300 116q6 -6 11 0q5 -6 11 0M284 66q5 -5 9 0q4 -5 9 0"/>
      </g>
      </svg>
      <div className="absolute inset-x-0 bottom-0 h-[300px] lg:h-[440px] lg:opacity-70 lg:[mask-image:linear-gradient(transparent,#000_40%)]">
      <svg aria-hidden="true" viewBox="0 0 800 420" preserveAspectRatio="xMidYMax slice" className="absolute bottom-0 left-0 h-full w-full">
      <g opacity=".13">
      <path d="M0 300 L120 190 L210 260 L330 150 L450 270 L560 200 L680 265 L800 180 V420 H0Z" fill="hsl(var(--muted-foreground))"/>
      </g>
      <g opacity=".16">
      <path d="M0 350 Q140 280 280 345 T560 335 T800 320 V420 H0Z" fill="hsl(var(--primary))"/>
      <g transform="translate(400 300)" fill="hsl(var(--primary))">
      <path d="M-130 20 Q-95 14 -70 -30 H70 Q95 14 130 20 Q80 30 0 28 Q-80 30 -130 20Z"/>
      <path d="M-78 -28 Q-52 -34 -40 -62 H40 Q52 -34 78 -28Z"/>
      <path d="M-84 28h14v72h-14zM-36 28h14v72h-14zM22 28h14v72h-14zM70 28h14v72h-14zM-100 100h200v10h-200z"/>
      </g>
      </g>
      <g opacity=".18">
      <path d="M40 420 Q54 255.0 68 90" stroke="hsl(var(--muted-foreground))" strokeWidth="5" fill="none"/>
      <path d="M50 304 q-22 -16 -44 -4 q22 2 44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M50 304 q22 -16 44 -4 q-22 2 -44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M53 265 q22 -16 44 -4 q-22 2 -44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M56 226 q-22 -16 -44 -4 q22 2 44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M60 187 q-22 -16 -44 -4 q22 2 44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M60 187 q22 -16 44 -4 q-22 2 -44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M63 148 q22 -16 44 -4 q-22 2 -44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M66 109 q-22 -16 -44 -4 q22 2 44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M92 420 Q112 290.0 132 160" stroke="hsl(var(--muted-foreground))" strokeWidth="5" fill="none"/>
      <path d="M106 328 q-22 -16 -44 -4 q22 2 44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M106 328 q22 -16 44 -4 q-22 2 -44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M111 298 q22 -16 44 -4 q-22 2 -44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M116 267 q-22 -16 -44 -4 q22 2 44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M120 236 q-22 -16 -44 -4 q22 2 44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M120 236 q22 -16 44 -4 q-22 2 -44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M125 206 q22 -16 44 -4 q-22 2 -44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M130 175 q-22 -16 -44 -4 q22 2 44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M752 420 Q736 245.0 720 70" stroke="hsl(var(--muted-foreground))" strokeWidth="5" fill="none"/>
      <path d="M741 296 q-22 -16 -44 -4 q22 2 44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M741 296 q22 -16 44 -4 q-22 2 -44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M737 255 q22 -16 44 -4 q-22 2 -44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M733 214 q-22 -16 -44 -4 q22 2 44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M729 173 q-22 -16 -44 -4 q22 2 44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M729 173 q22 -16 44 -4 q-22 2 -44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M726 132 q22 -16 44 -4 q-22 2 -44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M722 91 q-22 -16 -44 -4 q22 2 44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M708 420 Q686 300.0 664 180" stroke="hsl(var(--muted-foreground))" strokeWidth="5" fill="none"/>
      <path d="M692 335 q-22 -16 -44 -4 q22 2 44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M692 335 q22 -16 44 -4 q-22 2 -44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M687 307 q22 -16 44 -4 q-22 2 -44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M682 279 q-22 -16 -44 -4 q22 2 44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M677 251 q-22 -16 -44 -4 q22 2 44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M677 251 q22 -16 44 -4 q-22 2 -44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M672 222 q22 -16 44 -4 q-22 2 -44 4z" fill="hsl(var(--muted-foreground))"/>
      <path d="M667 194 q-22 -16 -44 -4 q22 2 44 4z" fill="hsl(var(--muted-foreground))"/>
      </g>
      </svg>
      </div>
    </div>
  );
}
