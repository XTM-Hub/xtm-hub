/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.schema.createTable('ProductReleaseSection_Epic', (table) => {
    table
      .uuid('product_release_section_id')
      .notNullable()
      .references('id')
      .inTable('ProductReleaseSection')
      .onDelete('CASCADE');
    table
      .uuid('epic_id')
      .notNullable()
      .references('id')
      .inTable('Epic')
      .onDelete('RESTRICT');
    table.primary(['product_release_section_id', 'epic_id']);
  });
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex.schema.dropTable('ProductReleaseSection_Epic');
}
