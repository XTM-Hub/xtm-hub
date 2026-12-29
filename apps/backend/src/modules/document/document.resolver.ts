import {
  DocumentResolvers,
  IntegrationType,
  MutationCreateDocumentArgs,
  MutationDeleteDocumentArgs,
  MutationResolvers,
  MutationUpdateDocumentArgs,
  QueryResolvers,
  Resolvers,
  ServiceInstance as ServiceInstanceModel,
  ServiceRestriction,
  ShareableResource,
  SubscriptionModel,
} from '../../__generated__/resolvers-types';
import { DocumentId } from '../../model/kanel/public/Document';
import { PortalContext } from '../../model/portal-context';
import { Guarded, Public } from '../../security/guarded/guarded.decorator';
import { loggedInGuard } from '../../security/guarded/guards/portal.guard';
import { serviceGuard } from '../../security/guarded/guards/service.guard';
import { fromArg } from '../../security/guarded/sources';
import { logApp } from '../../utils/app-logger.util';
import { toError } from '../../utils/error/error-guard.util';
import { ErrorCode, UnknownErrorCode } from '../../utils/error/error.code';
import { mapToGraphQLError } from '../../utils/error/error.mapping';
import { AlreadyExistsError } from '../../utils/error/error.util';
import { createRelayIdScalar } from '../../utils/scalar.util';
import { stripNulls } from '../../utils/typescript';
import { serviceInstanceUserOrganizationKey } from '../service/instance/service-instance.keys';
import { OPENAEV_SCENARIO_DOCUMENT_TYPE } from '../shareable-resource/openaev/scenario/scenario.model';
import { OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE } from '../shareable-resource/opencti/custom-dashboard/custom-dashboard.model';
import { OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE } from '../shareable-resource/opencti/custom-view/custom-view.model';
import { OPENCTI_INTEGRATION_DOCUMENT_TYPE } from '../shareable-resource/opencti/integration/integration.model';
import { OPENCTI_PLAYBOOK_DOCUMENT_TYPE } from '../shareable-resource/opencti/playbook/playbook.model';
import { DocumentApp } from './document.app';
import { subscriptionByServiceInstanceLoaderKey } from './document.dataloader';
import {
  DocumentUploaderModel,
  DocumentUploaderOrganizationModel,
  PERSONAL_SPACE_NAME,
} from './document.model';
import { canEditDocument } from './document.security';

const canCallerEditDocument = (
  { user, dataLoaders }: PortalContext,
  document: Parameters<typeof canEditDocument>[1]
) =>
  canEditDocument(
    user,
    document,
    ({ id, selected_organization_id }, serviceInstanceId) =>
      dataLoaders.serviceInstance.capabilitiesLoader.load(
        serviceInstanceUserOrganizationKey.create({
          serviceInstanceId,
          userId: id,
          organizationId: selected_organization_id,
        })
      )
  );

class DocumentMutations {
  @Guarded(
    serviceGuard<MutationCreateDocumentArgs>({
      serviceInstance: fromArg('serviceInstanceId'),
      capabilities: [ServiceRestriction.Upload],
    })
  )
  static readonly createDocument: NonNullable<
    MutationResolvers['createDocument']
  > = async (_, input) => {
    try {
      return await DocumentApp.createDocument({
        ...stripNulls(input),
        serviceInstanceId: input.serviceInstanceId,
      });
    } catch (error) {
      const normalizedError = toError(error);
      if (normalizedError.message.includes('document_type_slug_unique')) {
        throw AlreadyExistsError(ErrorCode.DocumentUniqueSlugError, {
          detail: normalizedError,
        });
      }
      throw mapToGraphQLError(error, UnknownErrorCode.DocumentCreateError);
    }
  };

  @Guarded(
    serviceGuard<MutationUpdateDocumentArgs>({
      serviceInstance: fromArg('serviceInstanceId'),
      capabilities: [ServiceRestriction.Upload],
    })
  )
  static readonly updateDocument: NonNullable<
    MutationResolvers['updateDocument']
  > = async (_, input) => {
    try {
      return await DocumentApp.updateDocument({
        ...stripNulls(input),
        parentDocumentId: input.documentId,
        serviceInstanceId: input.serviceInstanceId,
        existingImageIds: input.existingImageIds ?? [],
      });
    } catch (error) {
      const normalizedError = toError(error);
      if (normalizedError.message.includes('document_type_slug_unique')) {
        throw AlreadyExistsError(ErrorCode.DocumentUniqueSlugError, {
          detail: normalizedError,
        });
      }
      throw mapToGraphQLError(error, UnknownErrorCode.DocumentUpdateError);
    }
  };

  @Guarded(
    serviceGuard<MutationDeleteDocumentArgs>({
      serviceInstance: fromArg('service_instance_id'),
      capabilities: [ServiceRestriction.Delete],
    })
  )
  static readonly deleteDocument: NonNullable<
    MutationResolvers['deleteDocument']
  > = async (_, { documentId, service_instance_id }) => {
    try {
      return await DocumentApp.deleteDocument(documentId, service_instance_id);
    } catch (error) {
      throw mapToGraphQLError(error, UnknownErrorCode.DeleteDocumentError);
    }
  };

  @Public()
  static readonly incrementShareNumberDocument: NonNullable<
    MutationResolvers['incrementShareNumberDocument']
  > = async (_, { documentId }) => {
    try {
      return await DocumentApp.shareDocument(documentId);
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.IncrementShareNumberError
      );
    }
  };
}

// Declared on the interface only: every document type inherits these guarded resolvers
class DocumentProtectedFields {
  @Guarded(loggedInGuard())
  static readonly file_name: NonNullable<DocumentResolvers['file_name']> = ({
    file_name,
  }) => file_name;

  @Guarded(loggedInGuard())
  static readonly updater_id: NonNullable<DocumentResolvers['updater_id']> = ({
    updater_id,
  }) => updater_id;

  @Guarded(loggedInGuard())
  static readonly service_instance: NonNullable<
    DocumentResolvers['service_instance']
  > = async ({ service_instance_id }, _, context) => {
    if (!service_instance_id) return null;
    const serviceInstance =
      await context.dataLoaders.document.serviceInstanceByIdLoader.load(
        service_instance_id
      );
    return serviceInstance as unknown as ServiceInstanceModel;
  };

  @Guarded(loggedInGuard())
  static readonly subscription: NonNullable<DocumentResolvers['subscription']> =
    async ({ service_instance_id }, _, context) => {
      if (!service_instance_id) return null;
      const subscription =
        await context.dataLoaders.document.subscriptionByServiceInstanceLoader.load(
          subscriptionByServiceInstanceLoaderKey.create({
            organizationId: context.user.selected_organization_id,
            serviceInstanceId: service_instance_id,
          })
        );

      return subscription as unknown as SubscriptionModel;
    };
}

class DocumentQueries {
  @Public()
  static readonly publicDocuments: NonNullable<
    QueryResolvers['publicDocuments']
  > = async (_, input) => {
    try {
      return await DocumentApp.loadPublicDocuments(input);
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };

  @Public()
  static readonly publicDocumentsByServiceSlug: NonNullable<
    QueryResolvers['publicDocumentsByServiceSlug']
  > = async (_, { serviceInstanceSlug }) => {
    try {
      return await DocumentApp.loadPublicDocumentsByServiceSlug(
        serviceInstanceSlug
      );
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };

  @Public()
  static readonly publicDocumentSlugsByServiceSlug: NonNullable<
    QueryResolvers['publicDocumentSlugsByServiceSlug']
  > = async (_, { serviceInstanceSlug }) => {
    try {
      return await DocumentApp.loadPublicDocumentSlugsByServiceSlug(
        serviceInstanceSlug
      );
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };

  @Public()
  static readonly publicDocumentBySlug: NonNullable<
    QueryResolvers['publicDocumentBySlug']
  > = async (_, { serviceInstanceId, slug }) => {
    try {
      return await DocumentApp.loadPublicDocumentBySlug(
        serviceInstanceId,
        slug
      );
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };

  @Guarded(loggedInGuard())
  static readonly documents: NonNullable<QueryResolvers['documents']> = async (
    _,
    input
  ) => {
    try {
      return await DocumentApp.loadDocuments(input);
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };

  @Guarded(loggedInGuard())
  static readonly document: NonNullable<QueryResolvers['document']> = async (
    _,
    { documentId, serviceInstanceId }
  ) => {
    try {
      return await DocumentApp.loadDocument(documentId, serviceInstanceId);
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };

  @Public()
  static readonly mostDeployedDocuments: NonNullable<
    QueryResolvers['mostDeployedDocuments']
  > = async (_, { limit, platformIdentifiers }) => {
    try {
      return await DocumentApp.loadMostDeployedDocuments(
        limit,
        platformIdentifiers ?? undefined
      );
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };

  @Public()
  static readonly newestDocuments: NonNullable<
    QueryResolvers['newestDocuments']
  > = async (_, { limit, platformIdentifiers }) => {
    try {
      return await DocumentApp.loadNewestDocuments(
        limit,
        platformIdentifiers ?? undefined
      );
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };

  @Guarded(loggedInGuard())
  static readonly lastDeployedOverview: NonNullable<
    QueryResolvers['lastDeployedOverview']
  > = async (_, { limit, serviceInstanceId }) => {
    try {
      return await DocumentApp.loadLastDeployedOverview(
        limit,
        serviceInstanceId
      );
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };
}

const resolvers: Resolvers = {
  DocumentId: createRelayIdScalar<DocumentId>('Document'),

  Mutation: { ...DocumentMutations },
  Document: {
    ...DocumentProtectedFields,
    async __resolveType(document, context) {
      const TYPE_MAPPINGS = {
        [OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE]: 'CustomDashboard',
        [OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE]: 'CustomView',
        [OPENAEV_SCENARIO_DOCUMENT_TYPE]: 'OpenAEVScenario',
        [OPENCTI_PLAYBOOK_DOCUMENT_TYPE]: 'OpenCTIPlaybook',
      } as const;
      const INTEGRATION_MAPPINGS = {
        [IntegrationType.Connector]: 'Connector',
        [IntegrationType.CsvFeed]: 'CsvFeed',
        [IntegrationType.TaxiiFeed]: 'TaxiiFeed',
        [IntegrationType.RssFeed]: 'RssFeed',
        [IntegrationType.Stream]: 'Stream',
        [IntegrationType.ThirdPartyIntegration]: 'ThirdPartyIntegration',
      } as const;
      const mappedType =
        TYPE_MAPPINGS[document.type as keyof typeof TYPE_MAPPINGS];
      if (mappedType) {
        return mappedType;
      } else if (document.type === OPENCTI_INTEGRATION_DOCUMENT_TYPE) {
        const hydratedIntegrationType = (
          document as { integration_type?: IntegrationType }
        ).integration_type;
        const integrationType =
          hydratedIntegrationType ??
          (await context.dataLoaders.document.integrationTypeLoader.load(
            document.id
          ));
        if (integrationType) {
          const responseType =
            INTEGRATION_MAPPINGS[
              integrationType as keyof typeof INTEGRATION_MAPPINGS
            ];
          if (responseType) {
            return responseType;
          }
        }
      }
      logApp.warn(
        `Document resolver type - Unresolved document type ${document.type}`
      );
      return 'DefaultDocument';
    },

    children_documents: async ({ id }, _, context) =>
      (await context.dataLoaders.document.childrenDocumentsLoader.load(
        id
      )) as ShareableResource[],
    use_cases: ({ id }, _, context) =>
      context.dataLoaders.document.useCasesByDocumentIdLoader.load(id),
    uploader: ({ id }, _, context) =>
      context.dataLoaders.document.uploaderLoader.load(id),
    uploader_organization: ({ id }, _, context) =>
      context.dataLoaders.document.uploaderOrganizationLoader.load(id),
  },
  DocumentUploader: {
    email: async (parent, _, context) => {
      const uploader = parent as unknown as DocumentUploaderModel;
      const isEditor = await canCallerEditDocument(context, {
        service_instance_id: uploader._service_instance_id,
        uploader_organization_id: uploader._uploader_organization_id,
      });
      if (!isEditor) return null;
      const user = await context.dataLoaders.document.userLoader.load(
        uploader.id
      );
      return user?.email ?? null;
    },
  },
  DocumentUploaderOrganization: {
    name: async (parent, _, context) => {
      const organization =
        parent as unknown as DocumentUploaderOrganizationModel;
      if (!organization.personal_space) return organization.name;
      const isEditor = await canCallerEditDocument(context, {
        service_instance_id: organization._service_instance_id,
        uploader_organization_id: organization.id,
      });
      return isEditor ? organization.name : PERSONAL_SPACE_NAME;
    },
  },
  DeployedResource: {
    deployedBy: (parent, _, context) => {
      const { deployedById } = parent as unknown as {
        deployedById: string | null;
      };
      return deployedById
        ? context.dataLoaders.document.userLoader.load(deployedById)
        : null;
    },
  },
  Query: { ...DocumentQueries },
};

export default resolvers;
