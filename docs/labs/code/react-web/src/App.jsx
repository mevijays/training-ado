import { useEffect, useState } from 'react';
import { loadConfig } from './config';

export default function App({ load = loadConfig }) {
  const [config, setConfig] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    load().then(setConfig, (e) => setError(e.message));
  }, [load]);

  if (error) return <p role="alert">Could not start: {error}</p>;
  if (!config) return <p>Loading…</p>;
  return (
    <main>
      <h1>AZ-401 web</h1>
      <p>Environment: {config.environment}</p>
      <p>Version: {config.version}</p>
    </main>
  );
}
