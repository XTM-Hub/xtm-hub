import { db } from '../../../knexfile';
import type {
  FiligranProduct,
  PlatformIdentifier,
} from '../../__generated__/resolvers-types';
import type ProductVersion from '../../model/kanel/public/ProductVersion';
import type { ProductVersionInitializer } from '../../model/kanel/public/ProductVersion';

interface LoadRegisteredProductVersionsOptions {
  /** Case-insensitive substring match against the version string. */
  search?: string | null;
  /** Caps the number of returned rows. Omit to return every match. */
  limit?: number;
}

export const ManageProductVersionDomain = {
  loadProductVersionsCreatedBetween: (
    product: FiligranProduct,
    { after, until }: { after: Date; until: Date }
  ): Promise<ProductVersion[]> =>
    db<ProductVersion>('ProductVersion')
      .where('product', product)
      .where('created_at', '>', after)
      .where('created_at', '<=', until)
      .orderBy([
        { column: 'version_padded', order: 'desc' },
        { column: 'id', order: 'desc' },
      ]),

  loadProductVersionsAfterVersion: (
    product: FiligranProduct,
    { afterVersionPadded, until }: { afterVersionPadded: string; until: Date }
  ): Promise<ProductVersion[]> =>
    db<ProductVersion>('ProductVersion')
      .where('product', product)
      .where('version_padded', '>', afterVersionPadded)
      .where('created_at', '<=', until)
      .orderBy([
        { column: 'version_padded', order: 'desc' },
        { column: 'id', order: 'desc' },
      ]),

  registerProductVersion: async (
    initializer: ProductVersionInitializer
  ): Promise<void> => {
    await db<ProductVersion>('ProductVersion')
      .insert(initializer)
      .onConflict(['product', 'version'])
      .ignore();
  },

  loadRegisteredProductVersions: async (
    product: FiligranProduct | PlatformIdentifier,
    options: LoadRegisteredProductVersionsOptions = {}
  ): Promise<ProductVersion[]> => {
    const { search, limit } = options;
    return db<ProductVersion>('ProductVersion')
      .where('product', product)
      .modify((queryBuilder) => {
        if (search) {
          queryBuilder.whereILike('version', `%${search}%`);
        }
        if (limit) {
          queryBuilder.limit(limit);
        }
      })
      .orderBy([
        { column: 'version_padded', order: 'desc' },
        { column: 'id', order: 'desc' },
      ]);
  },
};
