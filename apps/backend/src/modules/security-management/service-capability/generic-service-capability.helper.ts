import { db } from '../../../../knexfile';
import { GenericServiceCapability } from '../../../__generated__/resolvers-types';
import { GenericServiceCapabilityMutator } from '../../../model/kanel/public/GenericServiceCapability';

export const GenericServiceCapabilityHelper = {
  loadGenericServiceCapabilityBy: async (
    field: GenericServiceCapabilityMutator
  ) => {
    // eslint-disable-next-line local/table-owner
    return db<GenericServiceCapability>('Generic_Service_Capability').where(
      field
    );
  },
};
