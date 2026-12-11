const SERVICE_DEFINITION_ID = '6bc2e4e8-f3a8-450f-9067-d5d49ebb8586';
const SERVICE_INSTANCE_ID = 'fbe5f442-0063-407e-9fdf-6a62868fc697';

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex('ServiceDefinition').insert({
    id: SERVICE_DEFINITION_ID,
    name: 'XTM Platform Releases',
    description:
      "Explore the monthly releases of the XTM Platform: what's new in OpenCTI, OpenAEV, XTM One and XTM Hub.",
    public: true,
    identifier: 'xtm_platform_releases',
  });

  await knex('ServiceInstance').insert({
    id: SERVICE_INSTANCE_ID,
    name: 'XTM Platform Releases',
    description:
      "Explore the monthly releases of the XTM Platform: what's new in OpenCTI, OpenAEV, XTM One and XTM Hub.",
    service_definition_id: SERVICE_DEFINITION_ID,
    public: false,
    slug: 'xtm-platform-releases',
  });

  await knex('Service_Capability').insert([
    {
      name: 'MANAGE_OPENCTI',
      description: 'The user can edit the OpenCTI section of a release',
      service_definition_id: SERVICE_DEFINITION_ID,
    },
    {
      name: 'MANAGE_OPENAEV',
      description: 'The user can edit the OpenAEV section of a release',
      service_definition_id: SERVICE_DEFINITION_ID,
    },
    {
      name: 'MANAGE_XTMHUB',
      description: 'The user can edit the XTM Hub section of a release',
      service_definition_id: SERVICE_DEFINITION_ID,
    },
    {
      name: 'MANAGE_XTMONE',
      description: 'The user can edit the XTM One section of a release',
      service_definition_id: SERVICE_DEFINITION_ID,
    },
    {
      name: 'MANAGE_MARKETING',
      description:
        'The user can edit the marketing part of a release and publish it',
      service_definition_id: SERVICE_DEFINITION_ID,
    },
  ]);
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex('ServiceInstance').where({ id: SERVICE_INSTANCE_ID }).del();
  await knex('Service_Capability')
    .where({ service_definition_id: SERVICE_DEFINITION_ID })
    .del();
  await knex('ServiceDefinition').where({ id: SERVICE_DEFINITION_ID }).del();
}
