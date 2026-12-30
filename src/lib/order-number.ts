/** Order numbers: CANUP-YYMMDD-NNNNN. */
export const ORDER_NUMBER_RE = /^CANUP-\d{6}-\d{5}$/;
export const isOrderNumber = (s: string) => ORDER_NUMBER_RE.test(s);
