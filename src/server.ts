import 'dotenv/config';
import { app } from './app.js';

const PORT = Number(process.env.PORT) || 4000;

app.listen(PORT, () => {
  console.log(`[KODAN Backend] API démarrée en local sur http://localhost:${PORT}`);
  console.log(`[KODAN Backend] Vérification santé : http://localhost:${PORT}/api/health`);
  console.log(`[KODAN Backend] Documentation Swagger : http://localhost:${PORT}/api-docs`);
});
