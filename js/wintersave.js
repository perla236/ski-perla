// What is kept of the winter night, checked: rockets in the backpack and the day Santa last gave something.
export const ROCKETS = 99, PACKS = [[5, 40], [20, 120]], BAUBLE = 10; // most one can carry, [pieces, €], and the price of a bauble
const whole = (n, most) => (Number.isInteger(n) && n > 0 ? Math.min(most, n) : 0);
export const cleanWinter = (s) => ({ rockets: whole(s?.rockets, ROCKETS), gift: whole(s?.gift, 1e6) });
