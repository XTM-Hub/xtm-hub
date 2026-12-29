import { Knex } from 'knex';
import { dbRaw, KnexQueryBuilder } from '../../../knexfile';
import { DocumentStatus } from '../../__generated__/resolvers-types';
import { isRequesterAdminPlatform } from '../access';
import { applyServiceInstanceVisibility } from './service-instance';

export const restrictDocumentToPublished = (qb: KnexQueryBuilder) => {
  return qb.where('Document.status', '=', DocumentStatus.Published);
};

const restrictDocumentToServiceInstance = (
  qb: KnexQueryBuilder,
  applyCondition: (builder: Knex.QueryBuilder) => void
) =>
  qb.where(function () {
    this.whereNull('Document.service_instance_id').orWhereExists(function () {
      this.select(dbRaw('1'))
        .from('ServiceInstance as securityServiceInstance')
        .whereRaw('??.id = ??.service_instance_id', [
          'securityServiceInstance',
          'Document',
        ])
        .andWhere(function () {
          applyCondition(this);
        });
    });
  });

export const restrictDocumentToPublicServiceInstance = (qb: KnexQueryBuilder) =>
  restrictDocumentToServiceInstance(qb, (builder) => {
    builder.where('securityServiceInstance.public', '=', true);
  });

export const restrictDocumentToAccessibleServiceInstance = (
  qb: KnexQueryBuilder
) =>
  restrictDocumentToServiceInstance(qb, (builder) => {
    applyServiceInstanceVisibility(builder, 'securityServiceInstance');
  });

// Per-service document paths: a platform admin may open any service, so its documents must follow
export const restrictDocumentToAccessibleServiceInstanceUnlessAdminPlatform = (
  qb: KnexQueryBuilder
) =>
  isRequesterAdminPlatform()
    ? qb
    : restrictDocumentToAccessibleServiceInstance(qb);
