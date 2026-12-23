import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creerDonneesInitiales } from './seed.js';
import type { BaseDonneesKodan } from './types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DOSSIER_DONNEES = path.resolve(__dirname, '..', 'data');
const FICHIER_DB = path.resolve(DOSSIER_DONNEES, 'kodan-db.json');

// Confinement strict du chemin de stockage
if (!FICHIER_DB.startsWith(DOSSIER_DONNEES + path.sep)) {
  throw new Error('Chemin de base de données invalide.');
}

const EST_SERVERLESS = Boolean(process.env.VERCEL);

let cacheMemoire: BaseDonneesKodan | null = null;

function chargerDepuisDisque(): BaseDonneesKodan {
  if (EST_SERVERLESS) {
    return creerDonneesInitiales();
  }
  try {
    if (!fs.existsSync(DOSSIER_DONNEES)) {
      fs.mkdirSync(DOSSIER_DONNEES, { recursive: true });
    }
    if (!fs.existsSync(FICHIER_DB)) {
      const initial = creerDonneesInitiales();
      fs.writeFileSync(FICHIER_DB, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const contenu = fs.readFileSync(FICHIER_DB, 'utf8');
    const base = JSON.parse(contenu) as BaseDonneesKodan;
    // Migration douce des anciennes bases sans comptes clients ni contenu éditorial
    if (!Array.isArray(base.comptesClients)) base.comptesClients = [];
    if (!base.contenuEditorial) {
      base.contenuEditorial = creerDonneesInitiales().contenuEditorial;
    }
    return base;
  } catch {
    return creerDonneesInitiales();
  }
}

export function lireBase(): BaseDonneesKodan {
  if (!cacheMemoire) {
    cacheMemoire = chargerDepuisDisque();
  }
  return cacheMemoire;
}

export function sauvegarderBase(base: BaseDonneesKodan): void {
  cacheMemoire = base;
  if (EST_SERVERLESS) {
    return;
  }
  try {
    if (!fs.existsSync(DOSSIER_DONNEES)) {
      fs.mkdirSync(DOSSIER_DONNEES, { recursive: true });
    }
    const fichierTemp = path.resolve(DOSSIER_DONNEES, 'kodan-db.tmp.json');
    if (!fichierTemp.startsWith(DOSSIER_DONNEES + path.sep)) {
      throw new Error('Chemin temporaire invalide.');
    }
    fs.writeFileSync(fichierTemp, JSON.stringify(base, null, 2), 'utf8');
    fs.renameSync(fichierTemp, FICHIER_DB);
  } catch (err) {
    console.error('[KODAN Store] Impossible de persister sur disque :', err);
  }
}

export function obtenirModeStockage(): string {
  return EST_SERVERLESS ? 'serverless-memoire' : 'fichier-json-local';
}
