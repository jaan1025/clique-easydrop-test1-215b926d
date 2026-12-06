import { format } from 'date-fns';

// Template-local VIEWER-LOCAL display formatter, carried over from the old
// `@airdrop/shared` dayjs util. The ported `./date` module is UTC-pinned by
// convention; this one deliberately renders in the viewer's zone (product copy
// like "CLAIM BEGINS July 12"). The formatter grammar is the dayjs token
// subset below, translated to date-fns — anything outside it throws (fail
// loud, never silently render a wrong date).
//
// Supported dayjs tokens: YYYY YY MMMM MMM MM M DD D HH H mm m ss s A

const DAYJS_TO_DATE_FNS: Record<string, string> = {
  YYYY: 'yyyy',
  YY: 'yy',
  MMMM: 'MMMM',
  MMM: 'MMM',
  MM: 'MM',
  M: 'M',
  DD: 'dd',
  D: 'd',
  HH: 'HH',
  H: 'H',
  mm: 'mm',
  m: 'm',
  ss: 'ss',
  s: 's',
  A: 'a',
};

// Known tokens longest-first, then any stray letter (→ unsupported, throws).
const TOKEN_RE = /YYYY|YY|MMMM|MMM|MM|M|DD|D|HH|H|mm|m|ss|s|A|[a-zA-Z]/g;

export const formatDate = (
  timeStamp: number,
  options?: { formatter?: string },
): string => {
  const { formatter = 'MM/DD/YY HH:mm' } = options || {};
  const translated = formatter.replace(TOKEN_RE, token => {
    const mapped = DAYJS_TO_DATE_FNS[token];
    if (!mapped) {
      throw new Error(
        `formatDate: unsupported dayjs token "${token}" in "${formatter}"`,
      );
    }
    return mapped;
  });
  return format(timeStamp, translated);
};
