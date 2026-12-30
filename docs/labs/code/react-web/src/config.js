// Loaded when the app starts, so one build works in every environment.
export async function loadConfig(fetchFn = fetch) {
  const res = await fetchFn('/config.json', { cache: 'no-store' });
  if (!res.ok) throw new Error(`config.json returned ${res.status}`);
  return res.json();
}
