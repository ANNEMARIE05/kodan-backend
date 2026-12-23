export const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'KODAN Groupe d’Intervention — API REST',
    version: '1.0.0',
    description:
      'Documentation OpenAPI / Swagger du backend KODAN (Site public, Catalogue, Devis, Programme 12 Villas Duplex, Contact et Backoffice Administrateur).',
  },
  servers: [
    {
      url: 'http://localhost:4000',
      description: 'Serveur local de développement',
    },
    {
      url: '/',
      description: 'Serveur courant',
    },
  ],
  tags: [
    { name: 'Santé', description: 'Vérification de l’état du serveur' },
    {
      name: 'Public — KODAN',
      description: 'Endpoints publics consommés par le site vitrine et e-commerce',
    },
    {
      name: 'Authentification',
      description: 'Initialisation et connexion administrateur (Bearer Token)',
    },
    {
      name: 'Administration',
      description: 'Gestion complète du Backoffice (requiert Authorization: Bearer <token>)',
    },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'HMAC-Token',
        description:
          'Jeton retourné par POST /api/auth/login ou POST /api/auth/bootstrap',
      },
    },
    schemas: {
      Pole: {
        type: 'string',
        enum: ['securite', 'immobilier', 'distribution'],
      },
      SpecificationTechnique: {
        type: 'object',
        properties: {
          libelle: { type: 'string' },
          valeur: { type: 'string' },
        },
        required: ['libelle', 'valeur'],
      },
      EtapeProtocole: {
        type: 'object',
        properties: {
          numero: { type: 'string' },
          titre: { type: 'string' },
          description: { type: 'string' },
        },
        required: ['numero', 'titre', 'description'],
      },
      ProduitCatalogue: {
        type: 'object',
        properties: {
          id: { type: 'string', example: 'prod-cam-4k' },
          reference: { type: 'string', example: 'KDN-SEC-001' },
          pole: { $ref: '#/components/schemas/Pole' },
          categorie: { type: 'string', example: 'Vidéosurveillance' },
          nom: { type: 'string', example: 'Kit Vidéosurveillance IP 4K' },
          resume: { type: 'string' },
          description: { type: 'string' },
          image: { type: 'string', example: '/assets/produit.jpg' },
          prixXof: { type: 'number', example: 1450000 },
          modeAcquisition: {
            type: 'string',
            enum: ['Achat', 'Location', 'Forfait'],
          },
          unite: { type: 'string', example: 'kit complet' },
          disponibilite: {
            type: 'string',
            enum: ['En stock', 'Sur commande', 'Déploiement 48h'],
          },
          garantie: { type: 'string', example: '24 mois' },
          specifications: {
            type: 'array',
            items: { $ref: '#/components/schemas/SpecificationTechnique' },
          },
          pointsForts: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'reference',
          'pole',
          'categorie',
          'nom',
          'prixXof',
          'modeAcquisition',
          'disponibilite',
        ],
      },
      ServiceKodan: {
        type: 'object',
        properties: {
          id: { type: 'string', example: 'sec-electronique' },
          codeReference: { type: 'string', example: 'SRV-SEC-01' },
          pole: { $ref: '#/components/schemas/Pole' },
          categorie: { type: 'string' },
          titre: { type: 'string' },
          resume: { type: 'string' },
          descriptionComplete: { type: 'string' },
          image: { type: 'string' },
          delaiDeploiement: { type: 'string' },
          zoneCouverture: { type: 'string' },
          tarifIndicatifXof: { type: 'number', example: 1200000 },
          uniteTarif: { type: 'string', example: 'par mission' },
          livrables: { type: 'array', items: { type: 'string' } },
          specifications: {
            type: 'array',
            items: { $ref: '#/components/schemas/SpecificationTechnique' },
          },
          protocole: {
            type: 'array',
            items: { $ref: '#/components/schemas/EtapeProtocole' },
          },
        },
        required: [
          'codeReference',
          'pole',
          'categorie',
          'titre',
          'tarifIndicatifXof',
        ],
      },
      CoordonneesClient: {
        type: 'object',
        properties: {
          nomComplet: { type: 'string', example: 'Jean-Baptiste Kouamé' },
          entreprise: { type: 'string', example: 'Sogemar Logistics SA' },
          email: { type: 'string', format: 'email', example: 'jb@sogemar.ci' },
          telephone: { type: 'string', example: '+225 07 08 45 21 10' },
          ville: { type: 'string', example: 'Abidjan' },
          notes: { type: 'string' },
        },
        required: ['nomComplet', 'email', 'telephone'],
      },
      LotVillaDuplex: {
        type: 'object',
        properties: {
          id: { type: 'string', example: 'lot-standard' },
          nom: { type: 'string', example: 'Villa Duplex — Lot Standard' },
          parcelle: { type: 'string', example: '208 m²' },
          surfaceUtile: { type: 'string', example: '145,92 m²' },
          lotsDisponibles: { type: 'integer', example: 4 },
          lotsTotaux: { type: 'integer', example: 6 },
          atout: { type: 'string', example: 'Cour privative + 2 stationnements' },
          prixIndicatifXof: { type: 'number', example: 85000000 },
        },
        required: [
          'nom',
          'parcelle',
          'surfaceUtile',
          'lotsDisponibles',
          'lotsTotaux',
          'atout',
          'prixIndicatifXof',
        ],
      },
      ParametresSite: {
        type: 'object',
        properties: {
          telephoneAffiche: { type: 'string', example: '+225 01 40 39 30 15' },
          whatsappNumero: { type: 'string', example: '2250140393015' },
          email: { type: 'string', format: 'email', example: 'contact@kodan-ci.com' },
          adresse: { type: 'string', example: 'Abidjan, Côte d’Ivoire' },
          horaires: { type: 'string', example: 'Lun–Sam · 08h00 – 18h00' },
        },
      },
      Erreur: {
        type: 'object',
        properties: {
          message: { type: 'string' },
        },
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['Santé'],
        summary: 'Vérifier l’état de santé du backend',
        responses: {
          200: {
            description: 'Serveur opérationnel',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    ok: { type: 'boolean' },
                    service: { type: 'string' },
                    storage: { type: 'string' },
                    timestamp: { type: 'string', format: 'date-time' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/kodan/services': {
      get: {
        tags: ['Public — KODAN'],
        summary: 'Lister les services KODAN',
        parameters: [
          {
            name: 'pole',
            in: 'query',
            required: false,
            schema: {
              type: 'string',
              enum: ['tous', 'securite', 'immobilier', 'distribution'],
              default: 'tous',
            },
          },
        ],
        responses: {
          200: {
            description: 'Liste des services',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/ServiceKodan' },
                },
              },
            },
          },
        },
      },
    },
    '/api/kodan/catalogue': {
      get: {
        tags: ['Public — KODAN'],
        summary: 'Lister les produits du catalogue',
        parameters: [
          {
            name: 'pole',
            in: 'query',
            required: false,
            schema: {
              type: 'string',
              enum: ['tous', 'securite', 'immobilier', 'distribution'],
              default: 'tous',
            },
          },
        ],
        responses: {
          200: {
            description: 'Liste des produits',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/ProduitCatalogue' },
                },
              },
            },
          },
        },
      },
    },
    '/api/kodan/villas/lots': {
      get: {
        tags: ['Public — KODAN'],
        summary: 'Récupérer les lots du Programme 12 Villas Duplex',
        responses: {
          200: {
            description: 'Liste des lots de villas',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/LotVillaDuplex' },
                },
              },
            },
          },
        },
      },
    },
    '/api/kodan/parametres': {
      get: {
        tags: ['Public — KODAN'],
        summary: 'Récupérer les coordonnées et paramètres publics du site',
        responses: {
          200: {
            description: 'Paramètres du site',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ParametresSite' },
              },
            },
          },
        },
      },
    },
    '/api/kodan/commandes': {
      post: {
        tags: ['Public — KODAN'],
        summary: 'Créer une nouvelle commande client',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  lignes: {
                    type: 'array',
                    minItems: 1,
                    items: {
                      type: 'object',
                      properties: {
                        produit: { $ref: '#/components/schemas/ProduitCatalogue' },
                        quantite: { type: 'integer', minimum: 1 },
                      },
                      required: ['produit', 'quantite'],
                    },
                  },
                  client: { $ref: '#/components/schemas/CoordonneesClient' },
                  modeLivraison: {
                    type: 'string',
                    enum: [
                      'Livraison sur site',
                      'Retrait dépôt KODAN',
                      'Installation clé en main',
                    ],
                  },
                },
                required: ['lignes', 'client', 'modeLivraison'],
              },
            },
          },
        },
        responses: {
          201: { description: 'Commande créée' },
          400: { description: 'Données invalides' },
        },
      },
    },
    '/api/kodan/devis': {
      post: {
        tags: ['Public — KODAN'],
        summary: 'Soumettre une demande de devis',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  parametres: {
                    type: 'object',
                    properties: {
                      polesSelectionnes: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/Pole' },
                      },
                      servicesIds: { type: 'array', items: { type: 'string' } },
                      envergure: {
                        type: 'string',
                        enum: ['standard', 'entreprise', 'industriel'],
                      },
                      urgence: {
                        type: 'string',
                        enum: ['planifie', 'prioritaire', 'immediat'],
                      },
                      dureeMois: { type: 'integer', minimum: 1, maximum: 60 },
                      surfaceOuEffectif: { type: 'number', minimum: 1 },
                      zoneOperation: {
                        type: 'string',
                        enum: ['urbaine', 'nationale', 'offshore_international'],
                      },
                      descriptionProjet: { type: 'string' },
                    },
                    required: [
                      'polesSelectionnes',
                      'servicesIds',
                      'envergure',
                      'urgence',
                      'dureeMois',
                      'surfaceOuEffectif',
                      'zoneOperation',
                    ],
                  },
                  client: { $ref: '#/components/schemas/CoordonneesClient' },
                },
                required: ['parametres', 'client'],
              },
            },
          },
        },
        responses: {
          201: { description: 'Devis enregistré avec estimation calculée' },
          400: { description: 'Demande invalide' },
        },
      },
    },
    '/api/kodan/villas/reservations': {
      post: {
        tags: ['Public — KODAN'],
        summary: 'Enregistrer une demande de visite / réservation de villa',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  lotId: { type: 'string', example: 'lot-standard' },
                  lotNom: { type: 'string', example: 'Villa Duplex — Lot Standard' },
                  objectif: { type: 'string', example: 'Résidence familiale' },
                  nomComplet: { type: 'string', example: 'Kouadio Marc' },
                  telephone: { type: 'string', example: '+225 07 08 09 10 11' },
                  email: { type: 'string', format: 'email', example: 'marc@exemple.ci' },
                  message: { type: 'string' },
                },
                required: [
                  'lotId',
                  'lotNom',
                  'objectif',
                  'nomComplet',
                  'telephone',
                  'email',
                ],
              },
            },
          },
        },
        responses: {
          201: { description: 'Réservation enregistrée' },
          400: { description: 'Données invalides' },
        },
      },
    },
    '/api/kodan/messages': {
      post: {
        tags: ['Public — KODAN'],
        summary: 'Envoyer un message de contact',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  nom: { type: 'string', example: 'Laurent Touré' },
                  telephone: { type: 'string', example: '+225 07 48 12 09 34' },
                  email: { type: 'string', example: 'l.toure@exemple.ci' },
                  besoin: { type: 'string', example: 'Pôle Sécurité & Intervention' },
                  message: { type: 'string' },
                },
                required: ['nom', 'telephone', 'besoin'],
              },
            },
          },
        },
        responses: {
          201: { description: 'Message enregistré' },
          400: { description: 'Message invalide' },
        },
      },
    },
    '/api/auth/status': {
      get: {
        tags: ['Authentification'],
        summary: 'Vérifier si un compte administrateur est initialisé',
        responses: {
          200: {
            description: 'Statut d’initialisation',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    initialise: { type: 'boolean' },
                    emailAdmin: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/auth/bootstrap': {
      post: {
        tags: ['Authentification'],
        summary: 'Créer le premier compte administrateur (une seule fois)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  nomComplet: { type: 'string', example: 'Administrateur KODAN' },
                  email: { type: 'string', example: 'admin@kodan-ci.com' },
                  motDePasse: { type: 'string', minLength: 8, example: 'KodanAdmin2026!' },
                },
                required: ['nomComplet', 'email', 'motDePasse'],
              },
            },
          },
        },
        responses: {
          201: { description: 'Compte créé et jeton Bearer retourné' },
          409: { description: 'Un compte administrateur existe déjà' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Authentification'],
        summary: 'Connexion administrateur (retourne un jeton Bearer)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  email: { type: 'string', example: 'admin@kodan-ci.com' },
                  motDePasse: { type: 'string', example: 'KodanAdmin2026!' },
                },
                required: ['email', 'motDePasse'],
              },
            },
          },
        },
        responses: {
          200: { description: 'Authentification réussie' },
          401: { description: 'Identifiants invalides' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Authentification'],
        summary: 'Récupérer le profil de l’administrateur connecté',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Profil administrateur' },
          401: { description: 'Non authentifié' },
        },
      },
    },
    '/api/auth/change-password': {
      post: {
        tags: ['Authentification'],
        summary: 'Changer le mot de passe administrateur',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  nouveauMotDePasse: { type: 'string', minLength: 8 },
                },
                required: ['nouveauMotDePasse'],
              },
            },
          },
        },
        responses: {
          200: { description: 'Mot de passe mis à jour' },
          401: { description: 'Non authentifié' },
        },
      },
    },
    '/api/admin/dashboard': {
      get: {
        tags: ['Administration'],
        summary: 'Charger l’ensemble des données du Backoffice',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Toutes les collections du Backoffice' },
          401: { description: 'Non authentifié' },
        },
      },
    },
    '/api/admin/produits': {
      post: {
        tags: ['Administration'],
        summary: 'Créer un produit du catalogue',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ProduitCatalogue' },
            },
          },
        },
        responses: {
          201: { description: 'Produit créé' },
          400: { description: 'Produit invalide' },
        },
      },
    },
    '/api/admin/produits/{id}': {
      put: {
        tags: ['Administration'],
        summary: 'Modifier un produit du catalogue',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ProduitCatalogue' },
            },
          },
        },
        responses: {
          200: { description: 'Produit mis à jour' },
          404: { description: 'Produit introuvable' },
        },
      },
      delete: {
        tags: ['Administration'],
        summary: 'Supprimer un produit du catalogue',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          204: { description: 'Produit supprimé' },
        },
      },
    },
    '/api/admin/services': {
      post: {
        tags: ['Administration'],
        summary: 'Créer un service',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ServiceKodan' },
            },
          },
        },
        responses: {
          201: { description: 'Service créé' },
        },
      },
    },
    '/api/admin/services/{id}': {
      put: {
        tags: ['Administration'],
        summary: 'Modifier un service',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ServiceKodan' },
            },
          },
        },
        responses: {
          200: { description: 'Service mis à jour' },
          404: { description: 'Service introuvable' },
        },
      },
      delete: {
        tags: ['Administration'],
        summary: 'Supprimer un service',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          204: { description: 'Service supprimé' },
        },
      },
    },
    '/api/admin/commandes/{id}/statut': {
      patch: {
        tags: ['Administration'],
        summary: 'Mettre à jour le statut d’une commande',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  statut: {
                    type: 'string',
                    enum: [
                      'Confirmée',
                      'En préparation',
                      'Planifiée',
                      'Livrée',
                      'Annulée',
                    ],
                  },
                },
                required: ['statut'],
              },
            },
          },
        },
        responses: {
          200: { description: 'Statut commande mis à jour' },
          404: { description: 'Commande introuvable' },
        },
      },
    },
    '/api/admin/commandes/{id}': {
      delete: {
        tags: ['Administration'],
        summary: 'Supprimer une commande',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          204: { description: 'Commande supprimée' },
        },
      },
    },
    '/api/admin/devis/{id}/statut': {
      patch: {
        tags: ['Administration'],
        summary: 'Mettre à jour le statut d’un devis',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  statut: {
                    type: 'string',
                    enum: [
                      'Étude en cours',
                      'Pré-validé',
                      'Envoyé au client',
                      'Accepté',
                      'Refusé',
                    ],
                  },
                },
                required: ['statut'],
              },
            },
          },
        },
        responses: {
          200: { description: 'Statut devis mis à jour' },
          404: { description: 'Devis introuvable' },
        },
      },
    },
    '/api/admin/devis/{id}': {
      delete: {
        tags: ['Administration'],
        summary: 'Supprimer un devis',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          204: { description: 'Devis supprimé' },
        },
      },
    },
    '/api/admin/villas/lots': {
      post: {
        tags: ['Administration'],
        summary: 'Ajouter un lot au Programme 12 Villas Duplex',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/LotVillaDuplex' },
            },
          },
        },
        responses: {
          201: { description: 'Lot créé' },
        },
      },
    },
    '/api/admin/villas/lots/{id}': {
      put: {
        tags: ['Administration'],
        summary: 'Modifier un lot de villa',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/LotVillaDuplex' },
            },
          },
        },
        responses: {
          200: { description: 'Lot mis à jour' },
          404: { description: 'Lot introuvable' },
        },
      },
      delete: {
        tags: ['Administration'],
        summary: 'Supprimer un lot de villa',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          204: { description: 'Lot supprimé' },
        },
      },
    },
    '/api/admin/villas/reservations/{id}/statut': {
      patch: {
        tags: ['Administration'],
        summary: 'Mettre à jour le statut d’une réservation de villa',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  statut: {
                    type: 'string',
                    enum: [
                      'Nouvelle',
                      'Visite planifiée',
                      'Dossier envoyé',
                      'Option posée',
                      'Clôturée',
                    ],
                  },
                },
                required: ['statut'],
              },
            },
          },
        },
        responses: {
          200: { description: 'Statut réservation mis à jour' },
          404: { description: 'Réservation introuvable' },
        },
      },
    },
    '/api/admin/villas/reservations/{id}': {
      delete: {
        tags: ['Administration'],
        summary: 'Supprimer une réservation de villa',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          204: { description: 'Réservation supprimée' },
        },
      },
    },
    '/api/admin/messages/{id}/statut': {
      patch: {
        tags: ['Administration'],
        summary: 'Mettre à jour le statut d’un message contact',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  statut: {
                    type: 'string',
                    enum: ['Nouveau', 'En cours', 'Traité'],
                  },
                },
                required: ['statut'],
              },
            },
          },
        },
        responses: {
          200: { description: 'Statut message mis à jour' },
          404: { description: 'Message introuvable' },
        },
      },
    },
    '/api/admin/messages/{id}': {
      delete: {
        tags: ['Administration'],
        summary: 'Supprimer un message contact',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          204: { description: 'Message supprimé' },
        },
      },
    },
    '/api/admin/parametres': {
      put: {
        tags: ['Administration'],
        summary: 'Mettre à jour les paramètres du site',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ParametresSite' },
            },
          },
        },
        responses: {
          200: { description: 'Paramètres mis à jour' },
          400: { description: 'Paramètres invalides' },
        },
      },
    },
  },
} as const;

