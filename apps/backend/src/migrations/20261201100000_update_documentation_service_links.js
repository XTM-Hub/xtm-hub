const DOCUMENTATION_URLS = [
  ['https://docs.opencti.io/latest/', 'https://filigran.io/docs/opencti/'],
  ['https://docs.openbas.io/latest/', 'https://filigran.io/docs/openaev/'],
  ['https://docs.xtmone.io/', 'https://filigran.io/docs/xtm-one/'],
];

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  for (const [oldUrl, newUrl] of DOCUMENTATION_URLS) {
    await knex('Service_Link').where({ url: oldUrl }).update({ url: newUrl });
  }
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  for (const [oldUrl, newUrl] of DOCUMENTATION_URLS) {
    await knex('Service_Link').where({ url: newUrl }).update({ url: oldUrl });
  }
}
