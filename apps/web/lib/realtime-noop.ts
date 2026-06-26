/* eslint-disable @typescript-eslint/no-unused-vars */
// Stub for @supabase/realtime-js in the Edge Runtime (middleware).
// The middleware only needs Supabase Auth — Realtime is never used there.
// Aliased via next.config.ts webpack config for nextRuntime === "edge".
// Must expose the same surface that @supabase/supabase-js calls at runtime.
export class RealtimeClient {
  setAuth(_token?: string | null) {}
  connect() {}
  disconnect(_code?: number, _reason?: string) {}
  channel(_topic: string, _params?: object) { return new RealtimeChannel(); }
  getChannels() { return []; }
  removeChannel(_channel: RealtimeChannel) { return Promise.resolve("ok" as const); }
  removeAllChannels() { return Promise.resolve([]); }
}

export class RealtimeChannel {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
  on(_type: string, _filter: object, _callback: Function) { return this; }
  // eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
  subscribe(_callback?: Function) { return this; }
  unsubscribe() { return Promise.resolve("ok" as const); }
}

export const REALTIME_LISTEN_TYPES = {};
export const REALTIME_POSTGRES_CHANGES_LISTEN_EVENT = {};
export const REALTIME_PRESENCE_LISTEN_EVENTS = {};
export const REALTIME_SUBSCRIBE_STATES = {};
