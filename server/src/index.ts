import { serve } from '@hono/node-server';

import { createApp } from './app.js';
import { closeDb } from './db.js';
import { prepareDemo } from './demo.js';
import { migrate } from './migrate.js';
import { vtkEnabled } from './vtk.js';

/** De server: eerst de migraties (ook voor de demowereld), dan luisteren. */
const port = Number(process.env.PORT ?? 4000);

await migrate();
await prepareDemo();
const server = serve({ fetch: createApp({ webDir: process.env.WEB_DIR }).fetch, port, hostname: '0.0.0.0' }, (info) => {
  console.log(`Schuss-server op poort ${info.port}${vtkEnabled ? ', met Inloggen met VTK' : ''}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close();
    void closeDb(5).then(() => process.exit(0));
  });
}
