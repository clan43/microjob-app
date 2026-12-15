// app/games/carrom/walletRules.ts
// The numbers of the game wallet (game coins, not real money). Used by the page and the API.
export const ENTRY_FEE = 10000;
export const POT = ENTRY_FEE * 2;
/** every player begins with this many coins */
export const START_COINS = 50000;
/** a player who can not pay the entry fee gets this many back, once a day */
export const REFILL_COINS = 20000;
