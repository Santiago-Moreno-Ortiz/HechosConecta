/** Reglas de vigencia: no acreditan por sí mismas una designación institucional. */
export const institutionalPermissions = [
  "PREPARE", "REQUEST_REVIEW", "REVIEW", "APPROVE", "AUTHORIZE_PUBLICATION", "PUBLISH", "MANAGE_AUTHORIZATIONS",
] as const;
export type InstitutionalPermission = (typeof institutionalPermissions)[number];

export type InstitutionalAuthorization = {
  subjectId: string;
  verifiedById: string;
  entity: string;
  permission: InstitutionalPermission;
  evidenceReference: string;
  designatedAt: Date;
  verifiedAt: Date;
  validUntil: Date | null;
  revokedAt: Date | null;
};

/** La comprobación depende de datos fiables, obtenidos en el servidor y bajo bloqueo. */
export function isAuthorizationEffective(
  authorization: InstitutionalAuthorization,
  subjectId: string,
  permission: InstitutionalPermission,
  now: Date,
): boolean {
  const instant = now.getTime();
  const designated = authorization.designatedAt.getTime();
  const verified = authorization.verifiedAt.getTime();
  const until = authorization.validUntil?.getTime();
  return Number.isFinite(instant) && Number.isFinite(designated) && Number.isFinite(verified)
    && (until === undefined || Number.isFinite(until))
    && authorization.entity === "ASOCIACIÓN HECHOS"
    && subjectId.trim().length > 0 && authorization.subjectId === subjectId
    && authorization.verifiedById.trim().length > 0 && authorization.verifiedById !== subjectId
    && authorization.permission === permission && authorization.evidenceReference.trim().length > 0
    && designated <= verified && verified <= instant
    && (until === undefined || (until > designated && instant < until))
    && authorization.revokedAt === null;
}
