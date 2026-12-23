const SINGLE_DRAFT_INDEX_NAME = 'product_release_single_draft';
const PUBLISHED_DATE_CHECK = 'product_release_published_date';

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.schema.createTable('ProductRelease', (table) => {
    table.uuid('id', { primaryKey: true }).defaultTo(knex.fn.uuid());
    table.string('title', 160).nullable();
    table.text('description').nullable();
    table
      .enum('status', ['draft', 'published'])
      .notNullable()
      .defaultTo('draft');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('external_published_at').nullable();
    table.check(
      "status <> 'published' OR external_published_at IS NOT NULL",
      [],
      PUBLISHED_DATE_CHECK
    );
  });

  await knex.raw(
    `CREATE UNIQUE INDEX ?? ON "ProductRelease" (status) WHERE status = 'draft'`,
    [SINGLE_DRAFT_INDEX_NAME]
  );

  await knex.schema.createTable('ProductReleaseSection', (table) => {
    table.uuid('id', { primaryKey: true }).defaultTo(knex.fn.uuid());
    table
      .uuid('product_release_id')
      .notNullable()
      .references('id')
      .inTable('ProductRelease')
      .onDelete('CASCADE');
    table.text('product').notNullable();
    table.text('description').notNullable().defaultTo('');
    table.timestamp('shared_at').nullable();
    table.unique(['product_release_id', 'product']);
  });
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex.schema.dropTable('ProductReleaseSection');
  await knex.schema.dropTable('ProductRelease');
}
