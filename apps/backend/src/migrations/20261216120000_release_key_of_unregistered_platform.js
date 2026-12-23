// A registration unregistered on purpose keeps its key when it holds no token (a registration always holds one of
// them), but no longer reserves it: another registration of the platform and tenant may enroll that key. A registration
// the Hub deactivated by itself (unregistered_at stays null) is still the platform's, and keeps its reservation.

const PLATFORM_KEY_UNIQUE = 'platformconfiguration_platform_tenant_key_unique';
// Stands for "no tenant" in the unique index, where two nulls would otherwise never collide.
const NO_TENANT = '00000000-0000-0000-0000-000000000000';

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.raw('DROP INDEX ??', [PLATFORM_KEY_UNIQUE]);
  await knex.raw(
    `CREATE UNIQUE INDEX ?? ON "PlatformConfiguration" (platform_id, COALESCE(tenant_id, '${NO_TENANT}'::uuid), public_key_id) WHERE public_key_id IS NOT NULL AND unregistered_at IS NULL`,
    [PLATFORM_KEY_UNIQUE]
  );
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  // An unregistered registration that shares its key with another one gives the key up, so the index can cover it
  // again: it held no token, so it gets one nobody knows, and stays unregistered.
  await knex.raw(
    `UPDATE "PlatformConfiguration" AS unregistered
     SET token = gen_random_uuid(), public_key = NULL, public_key_id = NULL, key_enrolled_at = NULL
     WHERE unregistered.unregistered_at IS NOT NULL
       AND unregistered.public_key_id IS NOT NULL
       AND EXISTS (
         SELECT 1 FROM "PlatformConfiguration" AS other
         WHERE other.service_instance_id <> unregistered.service_instance_id
           AND other.platform_id = unregistered.platform_id
           AND COALESCE(other.tenant_id, '${NO_TENANT}'::uuid) = COALESCE(unregistered.tenant_id, '${NO_TENANT}'::uuid)
           AND other.public_key_id = unregistered.public_key_id
       )`
  );
  await knex.raw('DROP INDEX ??', [PLATFORM_KEY_UNIQUE]);
  await knex.raw(
    `CREATE UNIQUE INDEX ?? ON "PlatformConfiguration" (platform_id, COALESCE(tenant_id, '${NO_TENANT}'::uuid), public_key_id) WHERE public_key_id IS NOT NULL`,
    [PLATFORM_KEY_UNIQUE]
  );
}
