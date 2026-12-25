import { keep } from './keep';

/** Whether the services from the server configuration have been connected. */
export const boot = keep('boot', () => ({ begun: false, done: false }));
