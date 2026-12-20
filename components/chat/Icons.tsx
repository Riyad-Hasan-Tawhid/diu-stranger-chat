import type { SVGProps } from 'react';

const base: SVGProps<SVGSVGElement> = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
export const SkipIcon = () => (<svg {...base}><path d="m5 4 10 8-10 8V4ZM19 5v14" /></svg>);
export const ExitIcon = () => (<svg {...base}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>);
export const SendIcon = () => (<svg {...base}><path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13" /></svg>);
export const SmileIcon = () => (<svg {...base}><circle cx="12" cy="12" r="10" /><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" /></svg>);
export const DotsIcon = () => (<svg {...base}><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></svg>);
export const ReplyIcon = () => (<svg {...base}><path d="M10 15 5 10l5-5M5 10h8a6 6 0 0 1 6 6v2" /></svg>);
export const FlagIcon = () => (<svg {...base}><path d="M4 22V4M4 4h13l-2 4 2 4H4" /></svg>);
export const SoundOnIcon = () => (<svg {...base}><path d="M11 5 6 9H3v6h3l5 4V5ZM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /></svg>);
export const SoundOffIcon = () => (<svg {...base}><path d="M11 5 6 9H3v6h3l5 4V5ZM17 9l5 6M22 9l-5 6" /></svg>);
export const ArrowLeft = () => (<svg {...base}><path d="m12 19-7-7 7-7M5 12h14" /></svg>);
export const ShieldIcon = () => (<svg {...base} width="14" height="14"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /></svg>);
