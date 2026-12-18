// Browser state for a tester who has already entered the beta password.
// The value is the first 16 characters of the password hash (see src/beta/gate.ts). Change both together.
export const UNLOCKED_STATE = {
  cookies: [],
  origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'spikeline:beta', value: 'd31d5e61eb611446' }] }],
};
export const LOCKED_STATE = { cookies: [], origins: [] };
