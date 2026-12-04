import { serve } from '@hono/node-server';

import { createApp } from './app.js';
import { sql } from './db.js';
import { migrate } from './migrate.js';
import { vtkEnabled } from './vtk.js';

/** De server: eerst de migraties, dan luisteren. */
const port = Number(process.env.PORT ?? 4000);

await migrate();
const server = serve({ fetch: createApp({ webDir: process.env.WEB_DIR }).fetch, port, hostname: '0.0.0.0' }, (info) => {
  console.log(`Schuss-server op poort ${info.port}${vtkEnabled ? ', met Inloggen met VTK' : ''}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close();
    void sql.end({ timeout: 5 }).then(() => process.exit(0));
  });
}
