/** Referencia interna contrastada con la web institucional; no es aprobación para publicación. */
export const institutionalIdentity = {
  verification: {
    checkedAt: "2026-12-23",
    level: "institutional-website",
    legalAndRegistryConfirmationPending: true,
  },
  verifiedOnInstitutionalWebsite: {
    name: "ASOCIACIÓN HECHOS",
    taxId: "G09421785",
    address: "Calle Molino Salinas, 3 bajo, 09007 Burgos, España",
    phone: "+34 947 202 373",
    generalEmail: "info@hechos.eu",
    website: "https://hechos.eu/",
    registrations: {
      national: "Grupo 1, sección 1, número 171067",
      municipal: "570",
      socialEntities: "09.0459E",
    },
    nature: "Entidad privada, independiente y sin ánimo de lucro",
    founded: 2003,
  },
  pendingConfirmation: {
    platformController: true,
    currentRegistryDetails: true,
    privacyContact: true,
    dataProtectionOfficer: true,
  },
  platformRequirements: {
    privateTraining: true,
    minimumAge: 18,
    freeOfCharge: true,
    publicRegistration: false,
    hostingRegion: "España o Unión Europea",
    language: "es",
  },
  sources: {
    legalNotice: "https://hechos.eu/aviso-legal/",
    contact: "https://hechos.eu/contacto/",
    about: "https://hechos.eu/quienes-somos/",
  },
} as const;
