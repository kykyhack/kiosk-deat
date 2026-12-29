// Ikòn liy senp (stroke). Koulè a swiv `currentColor`.
const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

function Svg({ size = 24, width = 2, children }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth={width} {...base}>
      {children}
    </svg>
  );
}

export const IconBack = (p) => <Svg {...p}><path d="M15 18l-6-6 6-6" /></Svg>;
export const IconNext = (p) => <Svg {...p}><path d="M9 6l6 6-6 6" /></Svg>;
export const IconDown = (p) => <Svg {...p}><path d="M6 9l6 6 6-6" /></Svg>;
export const IconPlus = (p) => <Svg {...p}><path d="M12 5v14" /><path d="M5 12h14" /></Svg>;
export const IconMinus = (p) => <Svg {...p}><path d="M5 12h14" /></Svg>;
export const IconClose = (p) => <Svg {...p}><path d="M6 6l12 12" /><path d="M18 6L6 18" /></Svg>;
export const IconCheck = (p) => <Svg {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>;
export const IconTable = (p) => (
  <Svg {...p}><path d="M3 11h18" /><path d="M5 11v9" /><path d="M19 11v9" /><path d="M8 11V6" /><path d="M16 11V6" /><path d="M6 6h12" /></Svg>
);
export const IconBag = (p) => <Svg {...p}><path d="M5 8h14l-1.5 12h-11z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></Svg>;
export const IconImage = (p) => (
  <Svg {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-9 8" /></Svg>
);
export const IconQr = (p) => (
  <Svg {...p}>
    <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" />
    <path d="M14 14h3v3h-3z" /><path d="M20 14v.01" /><path d="M14 20h.01" /><path d="M17 20h4v-3" />
  </Svg>
);
export const IconPhone = (p) => <Svg {...p}><rect x="6" y="2" width="12" height="20" rx="2" /><path d="M11 18h2" /></Svg>;
export const IconCard = (p) => <Svg {...p}><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /><path d="M6 15h4" /></Svg>;
export const IconClock = (p) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>;
export const IconBackspace = (p) => (
  <Svg {...p}><path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z" /><path d="M17 9l-5 6" /><path d="M12 9l5 6" /></Svg>
);
export const IconArrow = (p) => <Svg {...p}><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></Svg>;
export const IconPin = (p) => (
  <Svg {...p}><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></Svg>
);
export const IconWallet = (p) => (
  <Svg {...p}><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18" /><path d="M16 14.5h2" /></Svg>
);
export const IconUtensils = (p) => (
  <Svg {...p}><path d="M6 3v7a2 2 0 0 0 2 2v9" /><path d="M10 3v7a2 2 0 0 1-2 2" /><path d="M8 3v6" /><path d="M17 21V3c-2 1.5-3 4-3 7s1 4 3 4" /></Svg>
);
export const IconBox = (p) => (
  <Svg {...p}><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18" /><path d="M14 14.5h3v2" /></Svg>
);
export const IconBowl = (p) => (
  <Svg {...p}><path d="M3 12h18a9 9 0 0 1-18 0z" /><path d="M7 12a5 4 0 0 1 10 0" /><path d="M10 6c0-1 1-1.5 1-2.5M14 6c0-1 1-1.5 1-2.5" /></Svg>
);
export const IconCup = (p) => (
  <Svg {...p}><path d="M6 8h12l-1.5 13h-9z" /><path d="M5 8h14" /><path d="M13 8l2-5h3" /><path d="M8.5 13h7" /></Svg>
);
export const IconCake = (p) => (
  <Svg {...p}><path d="M4 21h16" /><path d="M5 21v-7h14v7" /><path d="M5 17c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 2-1" /><path d="M7 14l5-7 5 7" /><path d="M12 7V4" /></Svg>
);
export const IconCart = (p) => (
  <Svg {...p}><path d="M3 4h2l2.4 11h10.2l2-8H6.2" /><circle cx="9" cy="19.5" r="1.5" /><circle cx="17" cy="19.5" r="1.5" /></Svg>
);
export const IconCash = (p) => (
  <Svg {...p}><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 9.5v5M18 9.5v5" /></Svg>
);
export const IconAlert = (p) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 8v5" /><path d="M12 16.5v.01" /></Svg>;
