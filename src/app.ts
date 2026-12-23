import cors from 'cors';
import express, { type Request, type Response } from 'express';
import swaggerUi from 'swagger-ui-express';
import { z } from 'zod';
import {
  comparaisonSecuriseeChaine,
  estAdminInitialise,
  exigerAdmin,
  exigerClient,
  hacherMotDePasseScrypt,
  lireClientOptionnel,
  obtenirEmailEnv,
  obtenirPasscodeEnv,
  signerJetonAdmin,
  signerJetonClient,
  verifierMotDePasseScrypt,
  type RequeteAdmin,
  type RequeteClient,
} from './auth.js';
import { lireBase, obtenirModeStockage, sauvegarderBase } from './store.js';
import { swaggerDocument } from './swagger.js';
import type {
  CommandeClient,
  CompteClientStocke,
  DemandeDevisEnregistree,
  MessageContact,
  ProduitCatalogue,
  ReservationVilla,
  ServiceKodan,
} from './types.js';

export const app = express();

// Configuration CORS stricte (jamais de wildcard * sur endpoints authentifiés)
const originesAutorisees = (
  process.env.CORS_ORIGIN ??
  'https://kodan-lilac.vercel.app,http://localhost:3000,http://localhost:5173'
)
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || originesAutorisees.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('Origine non autorisée par la politique CORS.'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Client-Application',
      'X-Horodatage-Requete',
    ],
  })
);

app.use(express.json({ limit: '100kb' }));

function normaliserIdentifiant(valeur: string): string {
  const propre = valeur.trim().toLowerCase();
  if (propre.includes('@')) return propre;
  const compact = propre.replace(/[\s().-]+/g, '');
  if (compact.startsWith('+225')) return compact.slice(4);
  if (compact.startsWith('225') && compact.length === 13) return compact.slice(3);
  return compact;
}

// --- Schémas de validation Zod ---
const schemaBootstrap = z.object({
  nomComplet: z.string().trim().min(2).max(120),
  email: z.string().trim().min(4).max(160),
  motDePasse: z.string().min(8).max(128),
});

const schemaLogin = z.object({
  email: z.string().trim().min(4).max(160),
  motDePasse: z.string().min(1).max(128),
});

const schemaChangementMdp = z.object({
  nouveauMotDePasse: z.string().min(8).max(128),
});

const schemaCoordonnees = z.object({
  nomComplet: z.string().trim().min(2).max(120),
  entreprise: z.string().trim().max(160).optional().default(''),
  email: z.string().trim().email().max(160),
  telephone: z.string().trim().min(5).max(40),
  ville: z.string().trim().max(120).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

const schemaPole = z.enum(['securite', 'immobilier', 'distribution']);

const schemaUrlImageSure = z
  .string()
  .trim()
  .max(500)
  .default('')
  .refine(
    (val) => {
      if (!val) return true;
      if (val.startsWith('/') && !val.startsWith('//')) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'URL image non autorisée.' }
  );

const schemaProduit = z.object({
  id: z.string().trim().min(1).max(80).optional(),
  reference: z.string().trim().min(2).max(60),
  pole: schemaPole,
  categorie: z.string().trim().min(2).max(100),
  nom: z.string().trim().min(2).max(200),
  resume: z.string().trim().max(500).default(''),
  description: z.string().trim().max(2000).default(''),
  image: schemaUrlImageSure,
  prixXof: z.number().nonnegative(),
  modeAcquisition: z.enum(['Achat', 'Location', 'Forfait']),
  unite: z.string().trim().max(100).default('unité'),
  disponibilite: z.enum(['En stock', 'Sur commande', 'Déploiement 48h']),
  garantie: z.string().trim().max(120).default('12 mois'),
  specifications: z
    .array(z.object({ libelle: z.string(), valeur: z.string() }))
    .optional()
    .default([]),
  pointsForts: z.array(z.string()).optional().default([]),
});

const schemaService = z.object({
  id: z.string().trim().min(1).max(80).optional(),
  codeReference: z.string().trim().min(2).max(60),
  pole: schemaPole,
  categorie: z.string().trim().min(2).max(100),
  titre: z.string().trim().min(2).max(200),
  resume: z.string().trim().max(500).default(''),
  descriptionComplete: z.string().trim().max(2500).default(''),
  image: schemaUrlImageSure,
  delaiDeploiement: z.string().trim().max(120).default('Sur planification'),
  zoneCouverture: z.string().trim().max(160).default('Nationale'),
  tarifIndicatifXof: z.number().nonnegative(),
  uniteTarif: z.string().trim().max(120).default('par mission'),
  livrables: z.array(z.string()).optional().default([]),
  specifications: z
    .array(z.object({ libelle: z.string(), valeur: z.string() }))
    .optional()
    .default([]),
  protocole: z
    .array(
      z.object({
        numero: z.string(),
        titre: z.string(),
        description: z.string(),
      })
    )
    .optional()
    .default([]),
});

const schemaStatutCommande = z.object({
  statut: z.enum([
    'Confirmée',
    'En préparation',
    'Planifiée',
    'Livrée',
    'Annulée',
  ]),
});

const schemaStatutDevis = z.object({
  statut: z.enum([
    'Étude en cours',
    'Pré-validé',
    'Envoyé au client',
    'Accepté',
    'Refusé',
  ]),
});

const schemaStatutVilla = z.object({
  statut: z.enum([
    'Nouvelle',
    'Visite planifiée',
    'Dossier envoyé',
    'Option posée',
    'Clôturée',
  ]),
});

const schemaStatutMessage = z.object({
  statut: z.enum(['Nouveau', 'En cours', 'Traité']),
});

const schemaLotVilla = z.object({
  nom: z.string().trim().min(2).max(160),
  parcelle: z.string().trim().min(1).max(60),
  surfaceUtile: z.string().trim().min(1).max(60),
  lotsDisponibles: z.number().int().min(0),
  lotsTotaux: z.number().int().min(1),
  atout: z.string().trim().max(240),
  prixIndicatifXof: z.number().nonnegative(),
});

const schemaParametres = z.object({
  telephoneAffiche: z.string().trim().min(4).max(60).optional(),
  whatsappNumero: z.string().trim().min(6).max(30).optional(),
  email: z.string().trim().email().max(160).optional(),
  adresse: z.string().trim().min(4).max(240).optional(),
  horaires: z.string().trim().min(4).max(200).optional(),
});

// --- Schémas Espace Client ---
const schemaInscriptionClient = z.object({
  nomComplet: z.string().trim().min(2).max(120),
  entreprise: z.string().trim().max(160).optional().default(''),
  email: z.string().trim().email().max(160),
  telephone: z.string().trim().max(40).optional().default(''),
  motDePasse: z.string().min(8).max(128),
});

const schemaConnexionClient = z.object({
  email: z.string().trim().email().max(160),
  motDePasse: z.string().min(1).max(128),
});

const schemaProfilClient = z.object({
  nomComplet: z.string().trim().min(2).max(120).optional(),
  entreprise: z.string().trim().max(160).optional(),
  telephone: z.string().trim().max(40).optional(),
});

// --- Schémas Administration (création / modification complète des dossiers) ---
const schemaCoordonneesAdmin = z.object({
  nomComplet: z.string().trim().min(1).max(120),
  entreprise: z.string().trim().max(160).optional().default(''),
  email: z.string().trim().max(160).optional().default(''),
  telephone: z.string().trim().max(40).optional().default(''),
  ville: z.string().trim().max(120).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

const schemaModeLivraison = z.enum([
  'Livraison sur site',
  'Retrait dépôt KODAN',
  'Installation clé en main',
]);

const schemaCommandeAdmin = z.object({
  reference: z.string().trim().max(60).optional(),
  dateCreation: z.string().trim().max(40).optional(),
  statut: schemaStatutCommande.shape.statut.default('Confirmée'),
  lignes: z
    .array(
      z.object({
        produit: schemaProduit,
        quantite: z.number().int().min(1).max(999),
      })
    )
    .min(1),
  client: schemaCoordonneesAdmin,
  modeLivraison: schemaModeLivraison,
});

const schemaParametresDevis = z.object({
  polesSelectionnes: z.array(schemaPole),
  servicesIds: z.array(z.string()),
  envergure: z.enum(['standard', 'entreprise', 'industriel']),
  urgence: z.enum(['planifie', 'prioritaire', 'immediat']),
  dureeMois: z.number().int().min(1).max(60),
  surfaceOuEffectif: z.number().min(1).max(10000),
  zoneOperation: z.enum(['urbaine', 'nationale', 'offshore_international']),
  descriptionProjet: z.string().max(2000).default(''),
});

const schemaDevisAdmin = z.object({
  reference: z.string().trim().max(60).optional(),
  dateSoumission: z.string().trim().max(40).optional(),
  statut: schemaStatutDevis.shape.statut.default('Étude en cours'),
  parametres: schemaParametresDevis,
  estimationMinXof: z.number().nonnegative(),
  estimationMaxXof: z.number().nonnegative(),
  client: schemaCoordonneesAdmin,
});

const schemaReservationAdmin = z.object({
  reference: z.string().trim().max(60).optional(),
  dateCreation: z.string().trim().max(40).optional(),
  lotId: z.string().trim().min(1).max(80),
  lotNom: z.string().trim().min(1).max(160),
  objectif: z.string().trim().max(120).default(''),
  nomComplet: z.string().trim().min(1).max(120),
  telephone: z.string().trim().max(40).default(''),
  email: z.string().trim().max(160).default(''),
  message: z.string().trim().max(1500).default(''),
  statut: schemaStatutVilla.shape.statut.default('Nouvelle'),
});

const schemaMessageAdmin = z.object({
  reference: z.string().trim().max(60).optional(),
  dateCreation: z.string().trim().max(40).optional(),
  nom: z.string().trim().min(1).max(120),
  telephone: z.string().trim().max(40).default(''),
  email: z.string().trim().max(160).default(''),
  besoin: z.string().trim().max(160).default(''),
  message: z.string().trim().max(2000).default(''),
  statut: schemaStatutMessage.shape.statut.default('Nouveau'),
});

function calculerTotaux(lignes: { produit: { prixXof: number }; quantite: number }[]) {
  const sousTotalXof = lignes.reduce((acc, l) => acc + l.produit.prixXof * l.quantite, 0);
  const tvaXof = Math.round(sousTotalXof * 0.18);
  return { sousTotalXof, tvaXof, totalTtcXof: sousTotalXof + tvaXof };
}

function profilPublicClient(compte: CompteClientStocke) {
  return {
    id: compte.id,
    nomComplet: compte.nomComplet,
    entreprise: compte.entreprise,
    email: compte.email,
    telephone: compte.telephone,
    dateCreation: compte.dateCreation,
  };
}

// --- Documentation OpenAPI / Swagger UI ---
app.get('/api-docs.json', (_req: Request, res: Response) => {
  res.json(swaggerDocument);
});

app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(swaggerDocument, {
    customSiteTitle: 'KODAN API — Swagger Documentation',
    swaggerOptions: {
      persistAuthorization: true,
    },
  })
);

app.get('/api/docs', (_req: Request, res: Response) => {
  res.redirect('/api-docs');
});

// --- Route de santé ---
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'KODAN Backend API',
    storage: obtenirModeStockage(),
    timestamp: new Date().toISOString(),
  });
});

// --- Routes Authentification Backoffice ---
app.get('/api/auth/status', (_req: Request, res: Response) => {
  const base = lireBase();
  const emailEnv = obtenirEmailEnv();
  res.json({
    initialise: estAdminInitialise(),
    emailAdmin: emailEnv || base.compteAdmin?.email || undefined,
  });
});

app.post('/api/auth/bootstrap', (req: Request, res: Response) => {
  if (estAdminInitialise()) {
    res.status(409).json({
      message: 'Un compte administrateur est déjà configuré sur ce serveur.',
    });
    return;
  }
  const parsed = schemaBootstrap.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Données invalides.', details: parsed.error.flatten() });
    return;
  }

  const base = lireBase();
  const { selHex, hashHex } = hacherMotDePasseScrypt(parsed.data.motDePasse);
  base.compteAdmin = {
    email: parsed.data.email.toLowerCase(),
    nomComplet: parsed.data.nomComplet,
    selHex,
    hashHex,
    dateCreation: new Date().toISOString(),
  };
  sauvegarderBase(base);

  const token = signerJetonAdmin({
    email: base.compteAdmin.email,
    nomComplet: base.compteAdmin.nomComplet,
  });

  res.status(201).json({
    token,
    admin: {
      email: base.compteAdmin.email,
      nomComplet: base.compteAdmin.nomComplet,
    },
  });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const parsed = schemaLogin.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Identifiants mal formatés.' });
    return;
  }

  const emailSaisi = parsed.data.email.trim();
  const identifiantNormalise = normaliserIdentifiant(emailSaisi);
  const mdpSaisi = parsed.data.motDePasse;
  const passcodeEnv = obtenirPasscodeEnv();

  // Priorité à ADMIN_PASSCODE si défini dans l'environnement
  if (passcodeEnv.length > 0) {
    const emailAttendu = obtenirEmailEnv();
    const emailOk =
      !emailAttendu ||
      identifiantNormalise === normaliserIdentifiant(emailAttendu);
    const mdpOk = comparaisonSecuriseeChaine(mdpSaisi, passcodeEnv);
    if (!emailOk || !mdpOk) {
      res.status(401).json({ message: 'Identifiants administrateur invalides.' });
      return;
    }
    const adminInfo = {
      email: emailAttendu || emailSaisi,
      nomComplet: 'Administrateur KODAN',
    };
    res.json({
      token: signerJetonAdmin(adminInfo),
      admin: adminInfo,
    });
    return;
  }

  const base = lireBase();
  if (!base.compteAdmin) {
    res.status(409).json({
      message: 'Aucun compte administrateur initialisé. Utilisez /api/auth/bootstrap.',
    });
    return;
  }

  const emailOk =
    identifiantNormalise === normaliserIdentifiant(base.compteAdmin.email);
  const mdpOk = verifierMotDePasseScrypt(
    mdpSaisi,
    base.compteAdmin.selHex,
    base.compteAdmin.hashHex
  );

  if (!emailOk || !mdpOk) {
    res.status(401).json({ message: 'Identifiants administrateur invalides.' });
    return;
  }

  const adminInfo = {
    email: base.compteAdmin.email,
    nomComplet: base.compteAdmin.nomComplet,
  };
  res.json({
    token: signerJetonAdmin(adminInfo),
    admin: adminInfo,
  });
});

app.get('/api/auth/me', exigerAdmin, (req: RequeteAdmin, res: Response) => {
  res.json({ admin: req.admin });
});

app.put('/api/auth/me', exigerAdmin, (req: RequeteAdmin, res: Response) => {
  const schemaProfilAdmin = z.object({
    nomComplet: z.string().trim().min(2).max(120).optional(),
    email: z.string().trim().min(4).max(160).optional(),
  });
  const parsed = schemaProfilAdmin.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Informations de profil invalides.' });
    return;
  }
  const base = lireBase();
  if (!base.compteAdmin) {
    res.status(404).json({ message: 'Compte administrateur introuvable.' });
    return;
  }
  if (parsed.data.nomComplet) {
    base.compteAdmin.nomComplet = parsed.data.nomComplet;
  }
  if (parsed.data.email) {
    base.compteAdmin.email = parsed.data.email;
  }
  sauvegarderBase(base);
  const adminInfo = {
    email: base.compteAdmin.email,
    nomComplet: base.compteAdmin.nomComplet,
  };
  res.json({
    token: signerJetonAdmin(adminInfo),
    admin: adminInfo,
  });
});

app.post(
  '/api/auth/change-password',
  exigerAdmin,
  (req: RequeteAdmin, res: Response) => {
    if (obtenirPasscodeEnv().length > 0) {
      res.status(400).json({
        message:
          'Le mot de passe est géré par la variable serveur ADMIN_PASSCODE.',
      });
      return;
    }
    const parsed = schemaChangementMdp.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Le mot de passe doit faire au moins 8 caractères.' });
      return;
    }
    const base = lireBase();
    if (!base.compteAdmin) {
      res.status(404).json({ message: 'Compte administrateur introuvable.' });
      return;
    }
    const { selHex, hashHex } = hacherMotDePasseScrypt(
      parsed.data.nouveauMotDePasse
    );
    base.compteAdmin = {
      ...base.compteAdmin,
      selHex,
      hashHex,
    };
    sauvegarderBase(base);
    res.json({ ok: true });
  }
);

// --- Routes Espace Client (/api/clients/*) ---
app.post('/api/clients/inscription', (req: Request, res: Response) => {
  const parsed = schemaInscriptionClient.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: 'Données d’inscription invalides (e-mail valide et mot de passe de 8 caractères minimum).',
      details: parsed.error.flatten(),
    });
    return;
  }
  const base = lireBase();
  const email = parsed.data.email.toLowerCase();
  if (base.comptesClients.some((c) => c.email === email)) {
    res.status(409).json({ message: 'Un compte existe déjà avec cette adresse e-mail.' });
    return;
  }
  const { selHex, hashHex } = hacherMotDePasseScrypt(parsed.data.motDePasse);
  const compte: CompteClientStocke = {
    id: `cli-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    nomComplet: parsed.data.nomComplet,
    entreprise: parsed.data.entreprise,
    email,
    telephone: parsed.data.telephone,
    selHex,
    hashHex,
    dateCreation: new Date().toISOString(),
  };
  base.comptesClients.push(compte);
  sauvegarderBase(base);
  res.status(201).json({
    token: signerJetonClient(compte),
    client: profilPublicClient(compte),
  });
});

app.post('/api/clients/connexion', (req: Request, res: Response) => {
  const parsed = schemaConnexionClient.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Identifiants mal formatés.' });
    return;
  }
  const compte = lireBase().comptesClients.find(
    (c) => c.email === parsed.data.email.toLowerCase()
  );
  const mdpOk =
    compte !== undefined &&
    verifierMotDePasseScrypt(parsed.data.motDePasse, compte.selHex, compte.hashHex);
  if (!compte || !mdpOk) {
    res.status(401).json({ message: 'Adresse e-mail ou mot de passe incorrect.' });
    return;
  }
  res.json({
    token: signerJetonClient(compte),
    client: profilPublicClient(compte),
  });
});

app.get('/api/clients/moi', exigerClient, (req: RequeteClient, res: Response) => {
  const compte = lireBase().comptesClients.find((c) => c.id === req.client?.sub);
  if (!compte) {
    res.status(404).json({ message: 'Compte client introuvable.' });
    return;
  }
  res.json({ client: profilPublicClient(compte) });
});

app.put('/api/clients/moi', exigerClient, (req: RequeteClient, res: Response) => {
  const parsed = schemaProfilClient.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Profil invalide.' });
    return;
  }
  const base = lireBase();
  const compte = base.comptesClients.find((c) => c.id === req.client?.sub);
  if (!compte) {
    res.status(404).json({ message: 'Compte client introuvable.' });
    return;
  }
  Object.assign(compte, parsed.data);
  sauvegarderBase(base);
  res.json({ client: profilPublicClient(compte) });
});

app.get(
  '/api/clients/moi/historique',
  exigerClient,
  (req: RequeteClient, res: Response) => {
    const base = lireBase();
    const id = req.client?.sub;
    const email = (req.client?.email ?? '').toLowerCase();
    const appartient = (clientId: string | undefined, emailDossier: string) =>
      clientId === id || (!!email && emailDossier.trim().toLowerCase() === email);
    res.json({
      commandes: base.commandes.filter((c) => appartient(c.clientId, c.client.email)),
      devis: base.devis.filter((d) => appartient(d.clientId, d.client.email)),
      reservationsVillas: base.reservationsVillas.filter((r) =>
        appartient(r.clientId, r.email)
      ),
      messagesContact: base.messagesContact.filter((m) => appartient(m.clientId, m.email)),
    });
  }
);

// --- Routes Publiques /api/kodan/* ---
app.get('/api/kodan/services', (req: Request, res: Response) => {
  const pole = typeof req.query.pole === 'string' ? req.query.pole : 'tous';
  const services = lireBase().services;
  res.json(
    pole === 'tous' ? services : services.filter((s) => s.pole === pole)
  );
});

app.get('/api/kodan/catalogue', (req: Request, res: Response) => {
  const pole = typeof req.query.pole === 'string' ? req.query.pole : 'tous';
  const produits = lireBase().produits;
  res.json(
    pole === 'tous' ? produits : produits.filter((p) => p.pole === pole)
  );
});

app.get('/api/kodan/villas/lots', (_req: Request, res: Response) => {
  res.json(lireBase().lotsVillas);
});

app.get('/api/kodan/parametres', (_req: Request, res: Response) => {
  res.json(lireBase().parametresSite);
});

app.get('/api/kodan/poles', (_req: Request, res: Response) => {
  res.json(lireBase().contenuEditorial.polesActivite);
});

app.get('/api/kodan/contenu', (_req: Request, res: Response) => {
  res.json(lireBase().contenuEditorial);
});

app.post('/api/kodan/commandes', (req: Request, res: Response) => {
  const schemaCommande = z.object({
    lignes: z
      .array(
        z.object({
          produit: schemaProduit,
          quantite: z.number().int().min(1).max(999),
        })
      )
      .min(1),
    client: schemaCoordonnees,
    modeLivraison: z.enum([
      'Livraison sur site',
      'Retrait dépôt KODAN',
      'Installation clé en main',
    ]),
  });

  const parsed = schemaCommande.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Commande invalide.', details: parsed.error.flatten() });
    return;
  }

  const base = lireBase();
  const lignes = parsed.data.lignes.map((l) => {
    const officiel = l.produit.id
      ? base.produits.find((p) => p.id === l.produit.id)
      : undefined;
    return {
      produit: officiel ?? {
        ...l.produit,
        id: l.produit.id ?? `prod-${Date.now()}`,
      },
      quantite: l.quantite,
    };
  });
  const sousTotalXof = lignes.reduce(
    (acc, l) => acc + l.produit.prixXof * l.quantite,
    0
  );
  const tvaXof = Math.round(sousTotalXof * 0.18);
  const commande: CommandeClient = {
    id: `cmd-${Date.now()}`,
    reference: `KCM-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 89999)}`,
    dateCreation: new Date().toISOString(),
    statut: 'Confirmée',
    lignes,
    sousTotalXof,
    tvaXof,
    totalTtcXof: sousTotalXof + tvaXof,
    client: parsed.data.client,
    modeLivraison: parsed.data.modeLivraison,
    ...(lireClientOptionnel(req)?.sub ? { clientId: lireClientOptionnel(req)!.sub } : {}),
  };

  base.commandes.unshift(commande);
  sauvegarderBase(base);
  res.status(201).json(commande);
});

app.post('/api/kodan/devis', (req: Request, res: Response) => {
  const schemaDevis = z.object({
    parametres: z.object({
      polesSelectionnes: z.array(schemaPole).min(1),
      servicesIds: z.array(z.string()),
      envergure: z.enum(['standard', 'entreprise', 'industriel']),
      urgence: z.enum(['planifie', 'prioritaire', 'immediat']),
      dureeMois: z.number().int().min(1).max(60),
      surfaceOuEffectif: z.number().min(1).max(10000),
      zoneOperation: z.enum(['urbaine', 'nationale', 'offshore_international']),
      descriptionProjet: z.string().max(2000).default(''),
    }),
    client: schemaCoordonnees,
  });

  const parsed = schemaDevis.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Demande de devis invalide.' });
    return;
  }

  const base = lireBase();
  const { parametres, client } = parsed.data;
  const servicesChoisis = base.services.filter((s) =>
    parametres.servicesIds.includes(s.id)
  );
  let baseXof = servicesChoisis.reduce((acc, s) => acc + s.tarifIndicatifXof, 0);
  if (baseXof === 0) baseXof = parametres.polesSelectionnes.length * 850000;

  const coeffEnv =
    parametres.envergure === 'industriel'
      ? 2.15
      : parametres.envergure === 'entreprise'
        ? 1.45
        : 1;
  const coeffUrg =
    parametres.urgence === 'immediat'
      ? 1.25
      : parametres.urgence === 'prioritaire'
        ? 1.12
        : 1;
  const coeffZone =
    parametres.zoneOperation === 'offshore_international'
      ? 1.35
      : parametres.zoneOperation === 'nationale'
        ? 1.1
        : 1;
  const facteurVol = 1 + Math.min(parametres.surfaceOuEffectif, 500) * 0.0025;
  const facteurDuree = 1 + Math.max(0, parametres.dureeMois - 1) * 0.14;
  const centrale =
    baseXof * coeffEnv * coeffUrg * coeffZone * facteurVol * facteurDuree;

  const dossier: DemandeDevisEnregistree = {
    id: `devis-${Date.now()}`,
    reference: `KDV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    dateSoumission: new Date().toISOString(),
    statut: 'Étude en cours',
    parametres,
    estimationMinXof: Math.round((centrale * 0.9) / 10000) * 10000,
    estimationMaxXof: Math.round((centrale * 1.15) / 10000) * 10000,
    client,
    ...(lireClientOptionnel(req)?.sub ? { clientId: lireClientOptionnel(req)!.sub } : {}),
  };

  base.devis.unshift(dossier);
  sauvegarderBase(base);
  res.status(201).json(dossier);
});

app.post('/api/kodan/villas/reservations', (req: Request, res: Response) => {
  const schema = z.object({
    lotId: z.string().trim().min(1),
    lotNom: z.string().trim().min(1),
    objectif: z.string().trim().min(1).max(120),
    nomComplet: z.string().trim().min(2).max(120),
    telephone: z.string().trim().min(5).max(40),
    email: z.string().trim().email().max(160),
    message: z.string().trim().max(1500).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Demande de visite invalide.' });
    return;
  }

  const base = lireBase();
  const reservation: ReservationVilla = {
    id: `vil-${Date.now()}`,
    reference: `KDN-VIL-${Math.floor(1000 + Math.random() * 9000)}`,
    dateCreation: new Date().toISOString(),
    ...parsed.data,
    statut: 'Nouvelle',
    ...(lireClientOptionnel(req)?.sub ? { clientId: lireClientOptionnel(req)!.sub } : {}),
  };
  base.reservationsVillas.unshift(reservation);
  sauvegarderBase(base);
  res.status(201).json(reservation);
});

app.post('/api/kodan/messages', (req: Request, res: Response) => {
  const schema = z.object({
    nom: z.string().trim().min(2).max(120),
    telephone: z.string().trim().min(5).max(40),
    email: z.string().trim().max(160).optional().default(''),
    besoin: z.string().trim().min(2).max(160),
    message: z.string().trim().max(2000).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Message contact invalide.' });
    return;
  }

  const base = lireBase();
  const msg: MessageContact = {
    id: `msg-${Date.now()}`,
    reference: `KDN-MSG-${Math.floor(100 + Math.random() * 900)}`,
    dateCreation: new Date().toISOString(),
    ...parsed.data,
    statut: 'Nouveau',
    ...(lireClientOptionnel(req)?.sub ? { clientId: lireClientOptionnel(req)!.sub } : {}),
  };
  base.messagesContact.unshift(msg);
  sauvegarderBase(base);
  res.status(201).json(msg);
});

// --- Routes Administrateur Protégées (/api/admin/*) ---
app.get('/api/admin/dashboard', exigerAdmin, (_req: Request, res: Response) => {
  const base = lireBase();
  res.json({
    produits: base.produits,
    services: base.services,
    lotsVillas: base.lotsVillas,
    commandes: base.commandes,
    devis: base.devis,
    reservationsVillas: base.reservationsVillas,
    messagesContact: base.messagesContact,
    parametresSite: base.parametresSite,
    clients: base.comptesClients.map(profilPublicClient),
  });
});

// Produits CRUD
app.post('/api/admin/produits', exigerAdmin, (req: Request, res: Response) => {
  const parsed = schemaProduit.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Produit invalide.' });
    return;
  }
  const base = lireBase();
  const nouveau: ProduitCatalogue = {
    ...parsed.data,
    id: parsed.data.id ?? `prod-${Date.now()}`,
  };
  base.produits.unshift(nouveau);
  sauvegarderBase(base);
  res.status(201).json(nouveau);
});

app.put('/api/admin/produits/:id', exigerAdmin, (req: Request, res: Response) => {
  const parsed = schemaProduit.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Produit invalide.' });
    return;
  }
  const base = lireBase();
  const idx = base.produits.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ message: 'Produit introuvable.' });
    return;
  }
  base.produits[idx] = { ...parsed.data, id: req.params.id };
  sauvegarderBase(base);
  res.json(base.produits[idx]);
});

app.delete('/api/admin/produits/:id', exigerAdmin, (req: Request, res: Response) => {
  const base = lireBase();
  base.produits = base.produits.filter((p) => p.id !== req.params.id);
  sauvegarderBase(base);
  res.status(204).end();
});

// Services CRUD
app.post('/api/admin/services', exigerAdmin, (req: Request, res: Response) => {
  const parsed = schemaService.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Service invalide.' });
    return;
  }
  const base = lireBase();
  const nouveau: ServiceKodan = {
    ...parsed.data,
    id: parsed.data.id ?? `srv-${Date.now()}`,
  };
  base.services.unshift(nouveau);
  sauvegarderBase(base);
  res.status(201).json(nouveau);
});

app.put('/api/admin/services/:id', exigerAdmin, (req: Request, res: Response) => {
  const parsed = schemaService.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Service invalide.' });
    return;
  }
  const base = lireBase();
  const idx = base.services.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ message: 'Service introuvable.' });
    return;
  }
  base.services[idx] = { ...parsed.data, id: req.params.id };
  sauvegarderBase(base);
  res.json(base.services[idx]);
});

app.delete('/api/admin/services/:id', exigerAdmin, (req: Request, res: Response) => {
  const base = lireBase();
  base.services = base.services.filter((s) => s.id !== req.params.id);
  sauvegarderBase(base);
  res.status(204).end();
});

// Commandes
app.post('/api/admin/commandes', exigerAdmin, (req: Request, res: Response) => {
  const parsed = schemaCommandeAdmin.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Commande invalide.', details: parsed.error.flatten() });
    return;
  }
  const base = lireBase();
  const lignes = parsed.data.lignes.map((l) => ({
    produit: { ...l.produit, id: l.produit.id ?? `prod-${Date.now()}` },
    quantite: l.quantite,
  }));
  const commande: CommandeClient = {
    id: `cmd-${Date.now()}`,
    reference:
      parsed.data.reference ||
      `KCM-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 89999)}`,
    dateCreation: parsed.data.dateCreation || new Date().toISOString(),
    statut: parsed.data.statut,
    lignes,
    ...calculerTotaux(lignes),
    client: parsed.data.client,
    modeLivraison: parsed.data.modeLivraison,
  };
  base.commandes.unshift(commande);
  sauvegarderBase(base);
  res.status(201).json(commande);
});

app.put('/api/admin/commandes/:id', exigerAdmin, (req: Request, res: Response) => {
  const parsed = schemaCommandeAdmin.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Commande invalide.', details: parsed.error.flatten() });
    return;
  }
  const base = lireBase();
  const idx = base.commandes.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ message: 'Commande introuvable.' });
    return;
  }
  const existante = base.commandes[idx];
  const lignes = parsed.data.lignes.map((l) => ({
    produit: { ...l.produit, id: l.produit.id ?? `prod-${Date.now()}` },
    quantite: l.quantite,
  }));
  base.commandes[idx] = {
    ...existante,
    reference: parsed.data.reference || existante.reference,
    dateCreation: parsed.data.dateCreation || existante.dateCreation,
    statut: parsed.data.statut,
    lignes,
    ...calculerTotaux(lignes),
    client: parsed.data.client,
    modeLivraison: parsed.data.modeLivraison,
  };
  sauvegarderBase(base);
  res.json(base.commandes[idx]);
});

app.patch(
  '/api/admin/commandes/:id/statut',
  exigerAdmin,
  (req: Request, res: Response) => {
    const parsed = schemaStatutCommande.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Statut commande invalide.' });
      return;
    }
    const base = lireBase();
    const cmd = base.commandes.find((c) => c.id === req.params.id);
    if (!cmd) {
      res.status(404).json({ message: 'Commande introuvable.' });
      return;
    }
    cmd.statut = parsed.data.statut;
    sauvegarderBase(base);
    res.json(cmd);
  }
);

app.delete('/api/admin/commandes/:id', exigerAdmin, (req: Request, res: Response) => {
  const base = lireBase();
  base.commandes = base.commandes.filter((c) => c.id !== req.params.id);
  sauvegarderBase(base);
  res.status(204).end();
});

// Devis
app.post('/api/admin/devis', exigerAdmin, (req: Request, res: Response) => {
  const parsed = schemaDevisAdmin.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Devis invalide.', details: parsed.error.flatten() });
    return;
  }
  const base = lireBase();
  const dossier: DemandeDevisEnregistree = {
    id: `devis-${Date.now()}`,
    reference:
      parsed.data.reference ||
      `KDV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    dateSoumission: parsed.data.dateSoumission || new Date().toISOString(),
    statut: parsed.data.statut,
    parametres: parsed.data.parametres,
    estimationMinXof: parsed.data.estimationMinXof,
    estimationMaxXof: parsed.data.estimationMaxXof,
    client: parsed.data.client,
  };
  base.devis.unshift(dossier);
  sauvegarderBase(base);
  res.status(201).json(dossier);
});

app.put('/api/admin/devis/:id', exigerAdmin, (req: Request, res: Response) => {
  const parsed = schemaDevisAdmin.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Devis invalide.', details: parsed.error.flatten() });
    return;
  }
  const base = lireBase();
  const idx = base.devis.findIndex((d) => d.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ message: 'Devis introuvable.' });
    return;
  }
  const existant = base.devis[idx];
  base.devis[idx] = {
    ...existant,
    ...parsed.data,
    reference: parsed.data.reference || existant.reference,
    dateSoumission: parsed.data.dateSoumission || existant.dateSoumission,
  };
  sauvegarderBase(base);
  res.json(base.devis[idx]);
});

app.patch(
  '/api/admin/devis/:id/statut',
  exigerAdmin,
  (req: Request, res: Response) => {
    const parsed = schemaStatutDevis.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Statut devis invalide.' });
      return;
    }
    const base = lireBase();
    const d = base.devis.find((x) => x.id === req.params.id);
    if (!d) {
      res.status(404).json({ message: 'Devis introuvable.' });
      return;
    }
    d.statut = parsed.data.statut;
    sauvegarderBase(base);
    res.json(d);
  }
);

app.delete('/api/admin/devis/:id', exigerAdmin, (req: Request, res: Response) => {
  const base = lireBase();
  base.devis = base.devis.filter((d) => d.id !== req.params.id);
  sauvegarderBase(base);
  res.status(204).end();
});

// 12 Villas — Lots & Réservations
app.post(
  '/api/admin/villas/lots',
  exigerAdmin,
  (req: Request, res: Response) => {
    const parsed = schemaLotVilla.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Données du lot invalides.' });
      return;
    }
    const base = lireBase();
    const idBody =
      typeof req.body?.id === 'string' && req.body.id.trim().length > 0
        ? req.body.id.trim()
        : `lot-${Date.now()}`;
    const nouveau = {
      id: idBody,
      ...parsed.data,
      lotsDisponibles: Math.min(
        parsed.data.lotsDisponibles,
        parsed.data.lotsTotaux
      ),
    };
    base.lotsVillas.push(nouveau);
    sauvegarderBase(base);
    res.status(201).json(nouveau);
  }
);

app.put(
  '/api/admin/villas/lots/:id',
  exigerAdmin,
  (req: Request, res: Response) => {
    const parsed = schemaLotVilla.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Données du lot invalides.' });
      return;
    }
    const base = lireBase();
    const idx = base.lotsVillas.findIndex((l) => l.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ message: 'Lot introuvable.' });
      return;
    }
    base.lotsVillas[idx] = {
      id: req.params.id,
      ...parsed.data,
      lotsDisponibles: Math.min(
        parsed.data.lotsDisponibles,
        parsed.data.lotsTotaux
      ),
    };
    sauvegarderBase(base);
    res.json(base.lotsVillas[idx]);
  }
);

app.delete(
  '/api/admin/villas/lots/:id',
  exigerAdmin,
  (req: Request, res: Response) => {
    const base = lireBase();
    base.lotsVillas = base.lotsVillas.filter((l) => l.id !== req.params.id);
    sauvegarderBase(base);
    res.status(204).end();
  }
);

app.post(
  '/api/admin/villas/reservations',
  exigerAdmin,
  (req: Request, res: Response) => {
    const parsed = schemaReservationAdmin.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Réservation invalide.', details: parsed.error.flatten() });
      return;
    }
    const base = lireBase();
    const reservation: ReservationVilla = {
      ...parsed.data,
      id: `vil-${Date.now()}`,
      reference:
        parsed.data.reference || `KDN-VIL-${Math.floor(1000 + Math.random() * 9000)}`,
      dateCreation: parsed.data.dateCreation || new Date().toISOString(),
    };
    base.reservationsVillas.unshift(reservation);
    sauvegarderBase(base);
    res.status(201).json(reservation);
  }
);

app.put(
  '/api/admin/villas/reservations/:id',
  exigerAdmin,
  (req: Request, res: Response) => {
    const parsed = schemaReservationAdmin.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Réservation invalide.', details: parsed.error.flatten() });
      return;
    }
    const base = lireBase();
    const idx = base.reservationsVillas.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ message: 'Réservation introuvable.' });
      return;
    }
    const existante = base.reservationsVillas[idx];
    base.reservationsVillas[idx] = {
      ...existante,
      ...parsed.data,
      reference: parsed.data.reference || existante.reference,
      dateCreation: parsed.data.dateCreation || existante.dateCreation,
    };
    sauvegarderBase(base);
    res.json(base.reservationsVillas[idx]);
  }
);

app.patch(
  '/api/admin/villas/reservations/:id/statut',
  exigerAdmin,
  (req: Request, res: Response) => {
    const parsed = schemaStatutVilla.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Statut réservation invalide.' });
      return;
    }
    const base = lireBase();
    const item = base.reservationsVillas.find((r) => r.id === req.params.id);
    if (!item) {
      res.status(404).json({ message: 'Réservation introuvable.' });
      return;
    }
    item.statut = parsed.data.statut;
    sauvegarderBase(base);
    res.json(item);
  }
);

app.delete(
  '/api/admin/villas/reservations/:id',
  exigerAdmin,
  (req: Request, res: Response) => {
    const base = lireBase();
    base.reservationsVillas = base.reservationsVillas.filter(
      (r) => r.id !== req.params.id
    );
    sauvegarderBase(base);
    res.status(204).end();
  }
);

// Messages Contact
app.post('/api/admin/messages', exigerAdmin, (req: Request, res: Response) => {
  const parsed = schemaMessageAdmin.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Message invalide.', details: parsed.error.flatten() });
    return;
  }
  const base = lireBase();
  const msg: MessageContact = {
    ...parsed.data,
    id: `msg-${Date.now()}`,
    reference: parsed.data.reference || `KDN-MSG-${Math.floor(100 + Math.random() * 900)}`,
    dateCreation: parsed.data.dateCreation || new Date().toISOString(),
  };
  base.messagesContact.unshift(msg);
  sauvegarderBase(base);
  res.status(201).json(msg);
});

app.put('/api/admin/messages/:id', exigerAdmin, (req: Request, res: Response) => {
  const parsed = schemaMessageAdmin.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Message invalide.', details: parsed.error.flatten() });
    return;
  }
  const base = lireBase();
  const idx = base.messagesContact.findIndex((m) => m.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ message: 'Message introuvable.' });
    return;
  }
  const existant = base.messagesContact[idx];
  base.messagesContact[idx] = {
    ...existant,
    ...parsed.data,
    reference: parsed.data.reference || existant.reference,
    dateCreation: parsed.data.dateCreation || existant.dateCreation,
  };
  sauvegarderBase(base);
  res.json(base.messagesContact[idx]);
});

app.patch(
  '/api/admin/messages/:id/statut',
  exigerAdmin,
  (req: Request, res: Response) => {
    const parsed = schemaStatutMessage.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Statut message invalide.' });
      return;
    }
    const base = lireBase();
    const item = base.messagesContact.find((m) => m.id === req.params.id);
    if (!item) {
      res.status(404).json({ message: 'Message introuvable.' });
      return;
    }
    item.statut = parsed.data.statut;
    sauvegarderBase(base);
    res.json(item);
  }
);

app.delete('/api/admin/messages/:id', exigerAdmin, (req: Request, res: Response) => {
  const base = lireBase();
  base.messagesContact = base.messagesContact.filter(
    (m) => m.id !== req.params.id
  );
  sauvegarderBase(base);
  res.status(204).end();
});

// Paramètres du site
app.put('/api/admin/parametres', exigerAdmin, (req: Request, res: Response) => {
  const parsed = schemaParametres.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Paramètres invalides.' });
    return;
  }
  const base = lireBase();
  base.parametresSite = { ...base.parametresSite, ...parsed.data };
  sauvegarderBase(base);
  res.json(base.parametresSite);
});

// Contenu éditorial du site
app.put('/api/admin/contenu', exigerAdmin, (req: Request, res: Response) => {
  if (!req.body || typeof req.body !== 'object') {
    res.status(400).json({ message: 'Contenu éditorial invalide.' });
    return;
  }
  const base = lireBase();
  base.contenuEditorial = { ...base.contenuEditorial, ...req.body };
  sauvegarderBase(base);
  res.json(base.contenuEditorial);
});
