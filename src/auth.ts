import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { lireBase } from './store.js';

// Secret de signature des jetons Bearer : process.env.TOKEN_SECRET avec secours cryptographique en mémoire
const SECRET_JETON =
  process.env.TOKEN_SECRET && process.env.TOKEN_SECRET.trim().length >= 16
    ? process.env.TOKEN_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const DUREE_JETON_ADMIN_MS = 1000 * 60 * 60 * 12; // 12 heures
const DUREE_JETON_CLIENT_MS = 1000 * 60 * 60 * 24 * 7; // 7 jours

export type RoleJeton = 'admin' | 'client';

export interface PayloadJeton {
  /** Identifiant du compte (clients uniquement) */
  sub?: string;
  email: string;
  nomComplet: string;
  role: RoleJeton;
  exp: number;
}

export type PayloadJetonAdmin = PayloadJeton;

export interface RequeteAdmin extends Request {
  admin?: PayloadJeton;
}

export interface RequeteClient extends Request {
  client?: PayloadJeton;
}

export function hacherMotDePasseScrypt(motDePasse: string): {
  selHex: string;
  hashHex: string;
} {
  const selHex = crypto.randomBytes(16).toString('hex');
  const hashHex = crypto.scryptSync(motDePasse, selHex, 64).toString('hex');
  return { selHex, hashHex };
}

export function verifierMotDePasseScrypt(
  motDePasse: string,
  selHex: string,
  hashHexAttendu: string
): boolean {
  const hashCandidat = crypto.scryptSync(motDePasse, selHex, 64);
  const hashAttendu = Buffer.from(hashHexAttendu, 'hex');
  if (hashCandidat.length !== hashAttendu.length) return false;
  return crypto.timingSafeEqual(hashCandidat, hashAttendu);
}

export function comparaisonSecuriseeChaine(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signerJeton(donnees: PayloadJeton): string {
  const corpsB64 = Buffer.from(JSON.stringify(donnees), 'utf8').toString(
    'base64url'
  );
  const signature = crypto
    .createHmac('sha256', SECRET_JETON)
    .update(corpsB64)
    .digest('base64url');
  return `${corpsB64}.${signature}`;
}

export function signerJetonAdmin(payload: {
  email: string;
  nomComplet: string;
}): string {
  return signerJeton({
    email: payload.email,
    nomComplet: payload.nomComplet,
    role: 'admin',
    exp: Date.now() + DUREE_JETON_ADMIN_MS,
  });
}

export function signerJetonClient(payload: {
  id: string;
  email: string;
  nomComplet: string;
}): string {
  return signerJeton({
    sub: payload.id,
    email: payload.email,
    nomComplet: payload.nomComplet,
    role: 'client',
    exp: Date.now() + DUREE_JETON_CLIENT_MS,
  });
}

export function verifierJeton(jeton: string): PayloadJeton | null {
  const parties = jeton.split('.');
  if (parties.length !== 2) return null;
  const [corpsB64, sigRecue] = parties;
  const sigAttendue = crypto
    .createHmac('sha256', SECRET_JETON)
    .update(corpsB64)
    .digest('base64url');
  if (!comparaisonSecuriseeChaine(sigRecue, sigAttendue)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(corpsB64, 'base64url').toString('utf8')
    ) as PayloadJeton;
    if (!payload.email || typeof payload.exp !== 'number') return null;
    if (payload.role !== 'admin' && payload.role !== 'client') return null;
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

/** @deprecated conservé pour compatibilité : vérifie uniquement les jetons administrateur */
export function verifierJetonAdmin(jeton: string): PayloadJeton | null {
  const payload = verifierJeton(jeton);
  return payload?.role === 'admin' ? payload : null;
}

function extraireJeton(req: Request): string | null {
  const entete = req.headers.authorization;
  if (!entete || !entete.startsWith('Bearer ')) return null;
  return entete.slice('Bearer '.length).trim() || null;
}

export function obtenirPasscodeEnv(): string {
  return (process.env.ADMIN_PASSCODE ?? '').trim();
}

export function obtenirEmailEnv(): string {
  return (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
}

export function estAdminInitialise(): boolean {
  if (obtenirPasscodeEnv().length > 0) return true;
  return lireBase().compteAdmin !== null;
}

export function exigerAdmin(
  req: RequeteAdmin,
  res: Response,
  next: NextFunction
): void {
  const jeton = extraireJeton(req);
  if (!jeton) {
    res.status(401).json({ message: 'Authentification administrateur requise.' });
    return;
  }
  const payload = verifierJeton(jeton);
  if (!payload || payload.role !== 'admin') {
    res.status(401).json({ message: 'Session expirée ou jeton invalide.' });
    return;
  }
  req.admin = payload;
  next();
}

export function exigerClient(
  req: RequeteClient,
  res: Response,
  next: NextFunction
): void {
  const jeton = extraireJeton(req);
  if (!jeton) {
    res.status(401).json({ message: 'Connexion à votre espace client requise.' });
    return;
  }
  const payload = verifierJeton(jeton);
  if (!payload || payload.role !== 'client' || !payload.sub) {
    res.status(401).json({ message: 'Session client expirée. Veuillez vous reconnecter.' });
    return;
  }
  const compte = lireBase().comptesClients.find((c) => c.id === payload.sub);
  if (!compte) {
    res.status(401).json({ message: 'Compte client introuvable.' });
    return;
  }
  req.client = payload;
  next();
}

/** Retourne le client connecté si un jeton client valide est présent (routes publiques). */
export function lireClientOptionnel(req: Request): PayloadJeton | null {
  const jeton = extraireJeton(req);
  if (!jeton) return null;
  const payload = verifierJeton(jeton);
  return payload?.role === 'client' && payload.sub ? payload : null;
}
