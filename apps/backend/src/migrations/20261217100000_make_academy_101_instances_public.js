const ACADEMY_101_NAMES = ['OpenCTI 101', 'OpenAEV 101'];

const linkInstancesNamed = (knex) =>
  knex('ServiceInstance')
    .whereIn('name', ACADEMY_101_NAMES)
    .whereIn(
      'service_definition_id',
      knex('ServiceDefinition').where('identifier', 'link').select('id')
    );

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await linkInstancesNamed(knex).update({ public: true });
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await linkInstancesNamed(knex).update({ public: false });
}
