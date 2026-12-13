export class RequestError extends Error {
  constructor(public readonly status: number) {
    super(`Request failed (${status})`);
  }
}

export async function requestJson<T = void>(
  path: string,
  method = 'GET',
  body?: unknown
): Promise<T> {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: method === 'GET' ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    if (response.status === 401 && path.startsWith('/api/sections')) {
      window.location.replace('/login');
    }
    throw new RequestError(response.status);
  }
  return response.status === 204 ? undefined : response.json();
}
