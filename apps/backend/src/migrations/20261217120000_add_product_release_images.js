/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.schema.createTable('ProductReleaseSection_Document', (table) => {
    table
      .uuid('product_release_section_id')
      .notNullable()
      .references('id')
      .inTable('ProductReleaseSection')
      .onDelete('CASCADE');
    table
      .uuid('document_id')
      .notNullable()
      .references('id')
      .inTable('Document')
      .onDelete('CASCADE');
    table.primary(['product_release_section_id', 'document_id']);
    table.unique(['document_id']);
  });

  await knex.schema.createTable('ProductRelease_Document', (table) => {
    table
      .uuid('product_release_id')
      .notNullable()
      .references('id')
      .inTable('ProductRelease')
      .onDelete('CASCADE');
    table
      .uuid('document_id')
      .notNullable()
      .references('id')
      .inTable('Document')
      .onDelete('CASCADE');
    table.primary(['product_release_id', 'document_id']);
    table.unique(['document_id']);
  });
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex.schema.dropTable('ProductRelease_Document');
  await knex.schema.dropTable('ProductReleaseSection_Document');
}
