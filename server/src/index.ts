import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDatabase } from './db/migrate.js';
import { syncDemoPhotoHashes } from './agent/vision.js';
import { createApp } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 3000);
const db = initDatabase();

const demoPhotosDir = path.resolve(__dirname, '..', '..', '..', 'demo-assets', 'photos');
void syncDemoPhotoHashes(db, demoPhotosDir).catch((err) => {
  console.warn('Demo photo hash sync skipped:', err);
});

const { app } = createApp(db);

app.listen(port, () => {
  console.warn(`Sahayak server listening on http://localhost:${port}`);
});
