export type TurnstileVerifier = (token: string, ip: string) => Promise<boolean>;

export function createTurnstileVerifier(
  secret: string,
  request: typeof fetch = fetch,
): TurnstileVerifier {
  return async (token, ip) => {
    if (!token) return false;
    try {
      const response = await request('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: new URLSearchParams({ secret, response: token, remoteip: ip }),
        signal: AbortSignal.timeout(4000),
      });
      const body: unknown = await response.json();
      return (
        typeof body === 'object' && body !== null && 'success' in body && body.success === true
      );
    } catch {
      // Сбой Cloudflare не должен стоить бизнесу заявки: остаются ловушка, Origin и лимит частоты.
      return true;
    }
  };
}
