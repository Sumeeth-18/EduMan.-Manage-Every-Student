export const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-[#204E72] font-semibold text-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#113B5B] hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 dark:bg-[#B3CCE0] dark:text-[#111111] dark:hover:bg-[#D7E8F5] dark:hover:text-[#0A283F]';

export const BTN_POSITIVE =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-[#3F6038] font-semibold text-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#2C4F25] hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 dark:bg-[#5E8256] dark:text-white dark:hover:bg-[#759B6D] dark:hover:text-white';

export const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] font-semibold text-[#0A283F] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#8DADC6] hover:bg-[#EDF3F8] hover:text-[#0A283F] active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 dark:border-[#3A3A3A] dark:bg-[#202020] dark:text-[#F5F5F5] dark:hover:border-[#668DAC] dark:hover:bg-[#2E2E2E] dark:hover:text-[#FFFFFF]';

export const BTN_DANGER =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-red-300 bg-red-50 font-semibold text-red-700 transition-all duration-150 hover:-translate-y-0.5 hover:border-red-400 hover:bg-red-100 hover:text-red-800 active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 dark:border-red-800/80 dark:bg-red-950/50 dark:text-red-300 dark:hover:border-red-600 dark:hover:bg-red-900/70 dark:hover:text-red-100';

export const BTN_DANGER_SOLID =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-red-700 font-semibold text-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-red-800 active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 dark:bg-red-600 dark:text-white dark:hover:bg-red-500';

export const BTN_ICON =
  'inline-flex items-center justify-center rounded-lg p-1.5 text-[#0E324D] transition-colors duration-150 hover:bg-[#EDF3F8] hover:text-[#0A283F] active:scale-95 dark:text-[#B3CCE0] dark:hover:bg-[#2E2E2E] dark:hover:text-[#FFFFFF]';

export const MODAL_OVERLAY_MOTION = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.16 },
};

export const MODAL_PANEL_MOTION = {
  initial: { opacity: 0, scale: 0.97, y: 8 },
  animate: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.97, y: 6 },
  transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] as const },
};
