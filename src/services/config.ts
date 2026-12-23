/** What the server has been configured with. Everything is off without a server. */
export interface Config {
  spotifyClientId: string | null;
  apple: boolean;
}

export async function loadConfig(): Promise<Config> {
  try {
    const res = await fetch('/api/config');
    if (res.ok && res.headers.get('content-type')?.includes('json')) return await res.json();
  } catch {
    /* offline or no backend */
  }
  return { spotifyClientId: null, apple: false };
}
