/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.schema.createTable(
    'ProductReleaseSection_ProductVersion',
    (table) => {
      table
        .uuid('section_id')
        .notNullable()
        .references('id')
        .inTable('ProductReleaseSection')
        .onDelete('CASCADE');
      table
        .uuid('product_version_id')
        .notNullable()
        .references('id')
        .inTable('ProductVersion')
        .onDelete('CASCADE');
      table.primary(['section_id', 'product_version_id']);
      // A version belongs to one section only
      table.unique(['product_version_id']);
    }
  );
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex.schema.dropTable('ProductReleaseSection_ProductVersion');
}
