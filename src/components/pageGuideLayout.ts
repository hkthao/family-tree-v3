// Width shared by the column, page shells and floating actions.
export const PAGE_GUIDE_SPACE =
  "print:!pr-0 lg:pr-[calc(var(--ai-dock-w,0px)_+_var(--home-side-w,0px))] [&:has([data-home-side=open])]:[--home-side-w:328px] min-[1656px]:[&:has([data-home-side=open])]:[--home-side-w:368px] [&:has([data-home-side=closed])]:[--home-side-w:48px]";

export const PAGE_GUIDE_FRAME =
  "min-[1500px]:max-w-[1440px] min-[1500px]:[--frame-w:1440px]";
