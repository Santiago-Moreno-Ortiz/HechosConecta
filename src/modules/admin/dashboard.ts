import { database } from "../../lib/database";
import { AccessError } from "../auth/policy";
import { madridToday } from "../employment/public-contracts";

type CountRow = { status: string; count: number };
type UserCounts = { total: bigint; active: bigint; disabled: bigint; recent: bigint };
type ProgressCounts = { participants: bigint; completedLessons: bigint };
type StorageCount = { bytes: bigint };

function countsByStatus(rows: CountRow[]) {
  return Object.fromEntries(rows.map(row => [row.status, row.count])) as Record<string, number>;
}

export function formatStorageBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB", "PB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: value >= 100 ? 0 : 1 }).format(value)} ${units[unit]}`;
}

export async function adminDashboardSummary(actor: { role?: string }, now = new Date()) {
  if (actor.role !== "admin") throw new AccessError(403, "Acceso restringido.");
  const db = database();
  const recentSince = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const today = madridToday(now);

  const [userRows, courseRows, progressRows, mediaRows, storageRows, employmentRows, expiredOffers] = await Promise.all([
    db.$queryRaw<UserCounts[]>`
      SELECT count(*)::bigint AS total,
        count(*) FILTER (WHERE NOT banned)::bigint AS active,
        count(*) FILTER (WHERE banned)::bigint AS disabled,
        count(*) FILTER (WHERE "createdAt" >= ${recentSince})::bigint AS recent
      FROM "User"`,
    db.course.groupBy({ by: ["status"], _count: { _all: true } }),
    db.$queryRaw<ProgressCounts[]>`
      SELECT count(DISTINCT u.id)::bigint AS participants,
        count(lp.id) FILTER (WHERE lp."completedAt" IS NOT NULL)::bigint AS "completedLessons"
      FROM "LessonProgress" lp
      INNER JOIN "User" u ON u.id = lp."userId"
      WHERE u.role = 'user'`,
    db.mediaResource.groupBy({ by: ["status"], _count: { _all: true } }),
    db.$queryRaw<StorageCount[]>`
      SELECT COALESCE(sum(COALESCE("bytes", 0)::bigint + COALESCE("previewBytes", 0)::bigint), 0)::bigint AS bytes
      FROM "MediaResource"
      WHERE origin = 'LOCAL' AND status IN ('READY', 'ARCHIVED')`,
    db.employmentOffer.groupBy({ by: ["status"], _count: { _all: true } }),
    db.employmentOffer.count({ where: { status: "PUBLISHED", deadline: { lt: today } } }),
  ]);

  const user = userRows[0], progress = progressRows[0];
  const courses = countsByStatus(courseRows.map(row => ({ status: row.status, count: row._count._all })));
  const media = countsByStatus(mediaRows.map(row => ({ status: row.status, count: row._count._all })));
  const employment = countsByStatus(employmentRows.map(row => ({ status: row.status, count: row._count._all })));
  const publishedOffers = employment.PUBLISHED ?? 0;

  return {
    generatedAt: now.toISOString(),
    users: { total: Number(user.total), active: Number(user.active), disabled: Number(user.disabled), recent30Days: Number(user.recent) },
    training: {
      total: Object.values(courses).reduce((sum, count) => sum + count, 0),
      published: courses.PUBLISHED ?? 0, draft: courses.DRAFT ?? 0, archived: courses.ARCHIVED ?? 0,
      participantsWithProgress: Number(progress.participants), completedLessons: Number(progress.completedLessons),
    },
    multimedia: {
      total: Object.values(media).reduce((sum, count) => sum + count, 0),
      available: media.READY ?? 0, archived: media.ARCHIVED ?? 0,
      storedBytes: Number(storageRows[0].bytes),
    },
    employment: {
      total: Object.values(employment).reduce((sum, count) => sum + count, 0),
      published: publishedOffers, draft: employment.DRAFT ?? 0, archived: employment.ARCHIVED ?? 0,
      publishedExpired: expiredOffers, publishedCurrent: Math.max(0, publishedOffers - expiredOffers),
    },
  };
}
