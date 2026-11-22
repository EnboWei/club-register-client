const server = (import.meta.env.VITE_REGISTER_API || 'http://127.0.0.1:3315').replace(/\/$/, '');

export function photo(name) {
  return `${server}/photos/${encodeURIComponent(name)}`;
}

export function load(path, method = 'GET', value, signal) {
  return fetch(server + path, {
    method,
    signal,
    ...(value && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) }),
  }).then(async (response) => {
    const json = await response.json();
    if (!response.ok) {
      const error = new Error(json.error || 'Request failed.');
      error.status = response.status;
      throw error;
    }
    return json;
  });
}
