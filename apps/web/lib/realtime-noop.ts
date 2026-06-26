// Stub for @supabase/realtime-js in the Edge Runtime (middleware).
// The middleware only needs Supabase Auth — Realtime is never used there.
// Aliased via next.config.ts webpack config for nextRuntime === "edge".
export class RealtimeClient {}
export class RealtimeChannel {}
export const REALTIME_LISTEN_TYPES = {};
export const REALTIME_POSTGRES_CHANGES_LISTEN_EVENT = {};
export const REALTIME_PRESENCE_LISTEN_EVENTS = {};
export const REALTIME_SUBSCRIBE_STATES = {};
