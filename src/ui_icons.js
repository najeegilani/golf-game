// Icon set drawn for this game. Lines are 2.2 on a 24 grid with round ends; club heads are solid silhouettes.
const L=(d,x='')=>`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}${x}</svg>`;
const F=(d,vb='0 0 24 24',c='ic')=>`<svg class="${c}" viewBox="${vb}" fill="currentColor" aria-hidden="true">${d}</svg>`;
export const STAR='M12 2.6c.5 0 .9.3 1.1.7l2.3 4.9 5.3.7c1 .1 1.4 1.4.7 2.1l-3.9 3.7 1 5.3c.2 1-.9 1.8-1.8 1.3L12 18.7l-4.7 2.6c-.9.5-2-.3-1.8-1.3l1-5.3L2.6 11c-.7-.7-.3-2 .7-2.1l5.3-.7 2.3-4.9c.2-.4.6-.7 1.1-.7z';
export const icon={
  pause:F('<rect x="6.2" y="5" width="3.9" height="14" rx="1.6"/><rect x="13.9" y="5" width="3.9" height="14" rx="1.6"/>'),
  sliders:L('<path d="M4 8h8M18 8h2M4 16h2M12 16h8"/><circle cx="15" cy="8" r="2.6"/><circle cx="9" cy="16" r="2.6"/>'),
  trophy:L('<path d="M8 4h8v5.5a4 4 0 0 1-8 0zM8 6H4.6c0 3 1.2 4.6 3.6 5M16 6h3.4c0 3-1.2 4.6-3.6 5M12 13.8V17M8.6 20h6.8M10 17h4"/>'),
  shirt:L('<path d="M9 4 4 6.6l1.6 4.2L8 10v10h8V10l2.4.8L20 6.6 15 4c-.6 1.5-1.6 2.2-3 2.2S9.6 5.5 9 4z"/>'),
  left:L('<path d="M14.5 5.5 8 12l6.5 6.5"/>'),right:L('<path d="M9.5 5.5 16 12l-6.5 6.5"/>'),
  close:L('<path d="M6 6l12 12M18 6 6 18"/>'),check:L('<path d="M5 12.5 10 17.5 19.5 7"/>'),
  lock:L('<rect x="5.5" y="10.5" width="13" height="9.5" rx="2.5"/><path d="M8.3 10.5V8a3.7 3.7 0 0 1 7.4 0v2.5"/>'),
  flag:F('<path d="M6.2 3.2a1.2 1.2 0 0 1 2.4 0v.5l9.7 3.2c.8.3.8 1.4 0 1.7L8.6 12v8.8a1.2 1.2 0 0 1-2.4 0z"/>'),
  map:L('<path d="M8 21c-3.5-1-4.5-4-3-6.8s4.5-3 5-5.7C10.5 5 12.5 3 15.5 3S20 5.5 19 8.5s-4 3.2-4.5 6S12.5 22 8 21z"/><circle cx="15.3" cy="7" r="1.1" fill="currentColor" stroke="none"/>'),
  slope:L('<path d="M3 8c3-2.5 6-2.5 9 0s6 2.5 9 0M3 13.5c3-2.5 6-2.5 9 0s6 2.5 9 0M3 19c3-2.5 6-2.5 9 0s6 2.5 9 0"/>'),
  pin:F('<path fill-rule="evenodd" d="M12 2.500a7.200 7.200 0 0 1 7.200 7.200c0 4.600-4.300 8.300-6.300 11.300a1.100 1.100 0 0 1-1.800 0c-2-3-6.300-6.700-6.300-11.300A7.200 7.200 0 0 1 12 2.500zm0 4.400a2.800 2.800 0 1 0 0 5.600 2.800 2.800 0 0 0 0-5.600z"/>'),
  check2:L('<path d="M4 6.500 5.800 8.300 9 4.800M4 13.500l1.800 1.800L9 11.800M4.200 20h4M12.500 7H20M12.500 14H20M12.500 20H20"/>'),
  nine:L('<path d="M5 20V4l7 2.6L5 9.3M12 20c2.5 0 7-1.2 7-4s-3.5-3-3.5-5.5"/>'),
  three:L('<path d="M5 20V5l5 2-5 2M12 20v-9l4 1.6-4 1.6M18.5 20v-4"/>'),
  target:L('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6" fill="currentColor"/>'),
  bucket:L('<path d="M5 10h14l-1.6 9.2a1.5 1.5 0 0 1-1.5 1.2H8.1a1.5 1.5 0 0 1-1.5-1.2zM6.5 10a2.8 2.8 0 0 1 4.3-3.2A2.8 2.8 0 0 1 15.5 7 2.6 2.6 0 0 1 17.7 10"/>'),
  sun:L('<path d="M3 18h18M6.5 18a5.5 5.5 0 0 1 11 0M12 5v3M4.8 9.3l1.9 1.9M19.2 9.3l-1.9 1.9"/>'),
  redo:L('<path d="M5 11a7 7 0 1 1 1.5 5.5M5 5.5V11h5.5"/>'),
  wind:F('<path d="M12 2.5 18.5 20c.3.9-.6 1.7-1.4 1.2L12 18.4l-5.1 2.8c-.8.5-1.7-.3-1.4-1.2z"/>'),
  star:F(`<path d="${STAR}"/>`),up:F('<path d="M12 4l7 8h-4.5v8h-5v-8H5z"/>'),
};
// Heads seen from the player's side, hosel towards the upper right.
const heads={
  driver:'M35 6l4 1.5-6.5 17C31.5 31 26 35 18 35 9 35 4 31 4 25.5 4 19 11 15.5 19 15.5c5 0 9 1.2 11.5 3z',
  wood:'M35 6l4 1.5-6 17.5c-1 5.5-6 8.5-13 8.5-8 0-13-2.7-13-7.5 0-5 6-7.5 13-7.5 4.5 0 8 .8 10.3 2.3z',
  hybrid:'M35 6l4 1.5-6 18c-1 5-5 8-11.5 8-7 0-11.5-2-11.5-6.3C10 23 15 21 21.5 21c3.5 0 6.5.5 8.5 1.5z',
  iron:'M35.2 3l3.6 1-6.3 25.500c-.7 2.700-2.3 4.500-5 4.500H9.500C6.5 34 5 32 4.6 29.300L3 17.500C2.6 14 5.5 12 8.5 13.500L28 24.500l1.700-.5z',
  wedge:'M35.2 3l3.6 1-6.2 25.500c-1 4-3 6.500-6.6 6.500H12C7.5 36 5.3 33.5 4.5 30L2.3 17C1.5 12 5.5 8.5 10 11l18.5 12.5 1.200-.3z',
  putter:'M27 5h4.2v18H35c1.7 0 3 1.3 3 3v4c0 1.7-1.3 3-3 3H7c-1.7 0-3-1.3-3-3v-4c0-1.7 1.3-3 3-3h20z',
};
// Irons and wedges show their grooves
const grooves={iron:'M9 20.500l12.500 6.800M9.800 24.800l8.500 4.700',wedge:'M8.500 18l13 8.500M9 22.500l11 7.200M10 27l7 4.500'};
export const clubIcon=k=>F(`<path d="${heads[k]||heads.iron}"/>${grooves[k]?`<path d="${grooves[k]}" fill="none" stroke="#143130" stroke-width="1.600" stroke-linecap="round"/>`:''}`,'0 0 42 40','clubic');
