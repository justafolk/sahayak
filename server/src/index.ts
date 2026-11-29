import { initDatabase } from './db/migrate.js';
import { createApp } from './app.js';

const port = Number(process.env.PORT || 3000);
const db = initDatabase();
const { app } = createApp(db);

app.listen(port, () => {
  console.warn(`Sahayak server listening on http://localhost:${port}`);
});
