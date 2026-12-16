const UPLOAD_CAPABILITY_ID = '48446978-4c3b-499d-8bd8-9d287d09ca8e';
const DELETE_CAPABILITY_ID = '6a0f3581-76bc-4a69-8c4c-6d6bb79c9818';

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex('ServiceDefinition')
    .where({ identifier: 'openaev_scenarios' })
    .update({
      name: 'OpenAEV Scenarios Library',
      description:
        'Explore a range of OpenAEV Scenarios shared by the Filigran team',
    });
  await knex('Service_Capability').where({ id: UPLOAD_CAPABILITY_ID }).update({
    description: 'The user can upload OpenAEV Scenarios in this service.',
  });
  await knex('Service_Capability').where({ id: DELETE_CAPABILITY_ID }).update({
    description: 'The user can delete OpenAEV Scenarios in this service.',
  });
  await knex('Service_Link')
    .where({ name: 'OpenBAS Scenarios Library' })
    .update({ name: 'OpenAEV Scenarios Library' });
  await knex('Service_Link')
    .where({ name: 'OpenBAS Demo', url: 'https://demo.openbas.io' })
    .update({ name: 'OpenAEV Demo', url: 'https://demo.openaev.io/' });
  await knex('Service_Link')
    .where({ name: 'OpenBAS doc' })
    .update({ name: 'OpenAEV doc' });
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex('ServiceDefinition')
    .where({ identifier: 'openaev_scenarios' })
    .update({
      name: 'OpenBAS Scenarios Library',
      description:
        'Explore a range of OpenBAS Scenarios shared by the Filigran team',
    });
  await knex('Service_Capability').where({ id: UPLOAD_CAPABILITY_ID }).update({
    description: 'The user can upload OpenBAS Scenarios in this service.',
  });
  await knex('Service_Capability').where({ id: DELETE_CAPABILITY_ID }).update({
    description: 'The user can delete OpenBAS Scenarios in this service.',
  });
  await knex('Service_Link')
    .where({ name: 'OpenAEV Scenarios Library' })
    .update({ name: 'OpenBAS Scenarios Library' });
  await knex('Service_Link')
    .where({ name: 'OpenAEV Demo', url: 'https://demo.openaev.io/' })
    .update({ name: 'OpenBAS Demo', url: 'https://demo.openbas.io' });
  await knex('Service_Link')
    .where({ name: 'OpenAEV doc' })
    .update({ name: 'OpenBAS doc' });
}
