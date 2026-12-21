/*
 * Mirrors src/modules/saas-manager-instance/saas-manager-instance.helper.ts#readSaasManagerInstanceListedValues, with
 * the helpers it calls (toIsoDate, toFiniteNumber and percentToRatio of src/utils/format.ts, isRecord of
 * src/utils/typescript.ts). Duplicated here since migrations do not import application source code.
 */
const SLA_TARGET = 0.9998;
const SLA_RATIO_SCALE = 10_000;
const STORAGE_USAGE_HIGH_PERCENT = 80;
const BATCH_SIZE = 200;

const isRecord = (value) =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toFiniteNumber = (value) =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

const toIsoDate = (value) => {
  if (typeof value !== 'string' || value === '') {
    return null;
  }
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
};

// The percent of a storage usage, only with a positive limit.
const readUsagePercent = (usage) => {
  if (!isRecord(usage)) {
    return null;
  }
  return (toFiniteNumber(usage.limit) ?? 0) > 0
    ? toFiniteNumber(usage.percent)
    : null;
};

/**
 * @param {unknown} data
 * @returns {{ end_at: Date | null, health_issues: string[] | null }}
 */
const readListedValues = (data) => {
  const fields = isRecord(data) ? data : {};
  const storage = isRecord(fields.storage) ? fields.storage : null;
  const endAt = toIsoDate(fields.end_date);

  const slaPercent = toFiniteNumber(fields.sla_cmtd);
  const availability =
    slaPercent === null ? null : Number((slaPercent / 100).toPrecision(15));
  // A platform with PostgreSQL stores its data there; one without, in Elasticsearch.
  const databaseUsage = isRecord(storage?.postgres_used_size)
    ? storage.postgres_used_size
    : storage?.es_used_size;
  const measures = [
    {
      issue: 'availability',
      value: availability,
      hasIssue: (value) =>
        Math.round(value * SLA_RATIO_SCALE) <
        Math.round(SLA_TARGET * SLA_RATIO_SCALE),
    },
    {
      issue: 'database',
      value: readUsagePercent(databaseUsage),
      hasIssue: (value) => value > STORAGE_USAGE_HIGH_PERCENT,
    },
    {
      issue: 'file_storage',
      value: readUsagePercent(storage?.s3_used_size),
      hasIssue: (value) => value > STORAGE_USAGE_HIGH_PERCENT,
    },
  ];

  return {
    end_at: endAt === null ? null : new Date(endAt),
    health_issues: measures.every(({ value }) => value === null)
      ? null
      : measures
          .filter(({ value, hasIssue }) => value !== null && hasIssue(value))
          .map(({ issue }) => issue),
  };
};

/**
 * The values of an instance the board shows and the list filters on, computed once when SaaS Manager pushes it (toRow
 * of saas-manager-instance.app.ts) rather than read from its data at each query: the instant of its end date, and its
 * health issues. Nullable: the instances stored are backfilled from their data, so that the board filters and orders
 * them before SaaS Manager pushes them again. The instant replaces the UTC day of the end date (end_date), which only
 * ordered the list: it orders it the same, but for the end dates of the same day.
 *
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.schema.alterTable('SaasManagerInstance', (table) => {
    table.timestamp('end_at', { useTz: true });
    table.specificType('health_issues', 'text[]');
  });

  // One UPDATE per bounded-size chunk: the migration runs in a transaction, on one connection.
  const instances = await knex('SaasManagerInstance').select('id', 'data');
  for (let i = 0; i < instances.length; i += BATCH_SIZE) {
    const batch = instances.slice(i, i + BATCH_SIZE);
    await knex.raw(
      `UPDATE "SaasManagerInstance" AS instance
       SET end_at = listed.end_at, health_issues = listed.health_issues
       FROM (VALUES ${batch.map(() => '(?::uuid, ?::timestamptz, ?::text[])').join(', ')})
         AS listed(id, end_at, health_issues)
       WHERE instance.id = listed.id`,
      batch.flatMap(({ id, data }) => {
        const { end_at, health_issues } = readListedValues(data);
        return [id, end_at, health_issues];
      })
    );
  }

  await knex.schema.alterTable('SaasManagerInstance', (table) => {
    table.dropColumn('end_date');
  });
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex.schema.alterTable('SaasManagerInstance', (table) => {
    table.date('end_date');
  });
  // The UTC day of the end date, as the push stored it before.
  await knex('SaasManagerInstance').update({
    end_date: knex.raw("(end_at AT TIME ZONE 'UTC')::date"),
  });
  await knex.schema.alterTable('SaasManagerInstance', (table) => {
    table.dropColumn('end_at');
    table.dropColumn('health_issues');
  });
}
