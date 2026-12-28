import { v4 as uuidv4 } from 'uuid';
import { db } from '../../knexfile';
import {
  CompetitorTier,
  FiligranProduct,
  ManifestType,
  PlatformIdentifier,
  Timeline,
  VotingRoundStatus,
} from '../../src/__generated__/resolvers-types';
import Competitor, {
  CompetitorId,
  CompetitorMutator,
} from '../../src/model/kanel/public/Competitor';
import Document, {
  DocumentMutator,
} from '../../src/model/kanel/public/Document';
import Epic, { EpicId, EpicMutator } from '../../src/model/kanel/public/Epic';
import FeatureVote, {
  FeatureVoteInitializer,
  FeatureVoteMutator,
} from '../../src/model/kanel/public/FeatureVote';
import Manifest, {
  ManifestId,
  ManifestInitializer,
  ManifestMutator,
} from '../../src/model/kanel/public/Manifest';
import ManifestDocument, {
  ManifestDocumentMutator,
} from '../../src/model/kanel/public/ManifestDocument';
import ManifestRebuildQueue, {
  ManifestRebuildQueueId,
  ManifestRebuildQueueInitializer,
  ManifestRebuildQueueMutator,
} from '../../src/model/kanel/public/ManifestRebuildQueue';
import ObjectSolutionCategory, {
  ObjectSolutionCategoryMutator,
} from '../../src/model/kanel/public/ObjectSolutionCategory';
import ObjectUseCase, {
  ObjectUseCaseInitializer,
  ObjectUseCaseMutator,
} from '../../src/model/kanel/public/ObjectUseCase';
import OneClickDeployment, {
  OneClickDeploymentInitializer,
  OneClickDeploymentMutator,
} from '../../src/model/kanel/public/OneClickDeployment';
import Organization, {
  OrganizationId,
  OrganizationInitializer,
  OrganizationMutator,
} from '../../src/model/kanel/public/Organization';
import ProductRelease, {
  ProductReleaseId,
  ProductReleaseInitializer,
  ProductReleaseMutator,
} from '../../src/model/kanel/public/ProductRelease';
import ProductReleaseDocument, {
  ProductReleaseDocumentInitializer,
  ProductReleaseDocumentMutator,
} from '../../src/model/kanel/public/ProductReleaseDocument';
import ProductReleaseSection, {
  ProductReleaseSectionId,
  ProductReleaseSectionInitializer,
  ProductReleaseSectionMutator,
} from '../../src/model/kanel/public/ProductReleaseSection';
import ProductReleaseSectionDocument, {
  ProductReleaseSectionDocumentInitializer,
  ProductReleaseSectionDocumentMutator,
} from '../../src/model/kanel/public/ProductReleaseSectionDocument';
import ProductReleaseSectionEpic, {
  ProductReleaseSectionEpicInitializer,
  ProductReleaseSectionEpicMutator,
} from '../../src/model/kanel/public/ProductReleaseSectionEpic';
import ProductReleaseSectionProductVersion, {
  ProductReleaseSectionProductVersionInitializer,
  ProductReleaseSectionProductVersionMutator,
} from '../../src/model/kanel/public/ProductReleaseSectionProductVersion';
import ProductVersion, {
  ProductVersionId,
  ProductVersionInitializer,
  ProductVersionMutator,
} from '../../src/model/kanel/public/ProductVersion';
import { ServiceInstanceId } from '../../src/model/kanel/public/ServiceInstance';
import UseCase, {
  UseCaseInitializer,
  UseCaseMutator,
} from '../../src/model/kanel/public/UseCase';
import VotableFeature, {
  VotableFeatureId,
  VotableFeatureInitializer,
  VotableFeatureMutator,
} from '../../src/model/kanel/public/VotableFeature';
import VotingRound, {
  VotingRoundId,
  VotingRoundInitializer,
  VotingRoundMutator,
} from '../../src/model/kanel/public/VotingRound';
import { PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE } from '../../src/modules/product-release/product-release.const';
import { ManifestFragmentHelper } from '../../src/modules/shareable-resource/manifest-fragment/manifest-fragment.helper';
import { ManifestRebuildQueueStatus } from '../../src/modules/shareable-resource/manifest/manifest.consts';
import { XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID } from '../../src/portal.const';
import { TEST_ORGANIZATIONS } from '../tests.const';
import {
  mockPlatformConfig,
  TestPlatformConfigurationHelper,
} from './test-platform-configuration.helper';
import { TestAccessMatrixHelper } from './test.access-matrix.helper';
import { TestApiTokenHelper } from './test.api-token.helper';
import { TestAuth0Helper } from './test.auth0.helper';
import { TestContentTranslationHelper } from './test.content-translation.helper';
import { TestDeploymentHelper } from './test.deployment.helper';
import { TestDocumentHelper } from './test.document.helper';
import { TestGuardFixturesHelper } from './test.guard-fixtures.helper';
import { TestNewsfeedHelper } from './test.newsfeed.helper';
import { TestPlatformAssertionHelper } from './test.platform-assertion.helper';
import { TestPlatformCallerHelper } from './test.platform-caller.helper';
import { TestReleasesSceneHelper } from './test.releases-scene.helper';
import { TestSaasManagerInstanceHelper } from './test.saas-manager-instance.helper';
import { TestServiceInstanceSceneHelper } from './test.service-instance-scene.helper';
import { TestServiceHelper } from './test.service.helper';
import { TestSessionHelper } from './test.session.helper';
import { TestUserServiceSceneHelper } from './test.user-service-scene.helper';
import { TestUserHelper } from './test.user.helper';

export { seedDocuments } from './perf/test.document.perf.helper';
export type {
  SeedDocumentsOpts,
  SeedDocumentsResult,
} from './perf/test.document.perf.helper';
export { measureAvgDuration } from './perf/test.perf.helper';
export type { Cleanup } from './test.releases-scene.helper';
export { mockPlatformConfig };

export const DEFAULT_ONE_CLICK_PLATFORM_ID =
  'a1b2c3d4-0000-4000-8000-000000000001';

export const TestHelper = {
  ...TestDocumentHelper,
  ...TestServiceHelper,
  ...TestServiceInstanceSceneHelper,
  ...TestPlatformConfigurationHelper,
  ...TestPlatformCallerHelper,
  ...TestPlatformAssertionHelper,
  ...TestUserHelper,
  ...TestUserServiceSceneHelper,
  ...TestAuth0Helper,
  ...TestDeploymentHelper,
  ...TestNewsfeedHelper,
  ...TestContentTranslationHelper,
  ...TestSessionHelper,
  ...TestAccessMatrixHelper,
  ...TestApiTokenHelper,
  ...TestGuardFixturesHelper,
  ...TestSaasManagerInstanceHelper,
  ...TestReleasesSceneHelper,
  organization: {
    create: async (
      data?: Partial<OrganizationInitializer>
    ): Promise<Organization> => {
      const [organization] = await db<Organization>('Organization')
        .insert({
          id: uuidv4() as OrganizationId,
          name: `test-organization-${uuidv4()}`,
          personal_space: false,
          ...data,
        })
        .returning('*');
      return organization!;
    },
    load: async (
      field: OrganizationMutator
    ): Promise<Organization | undefined> => {
      return db<Organization>('Organization').where(field).select('*').first();
    },
    delete: async (field: OrganizationMutator) => {
      await db<Organization>('Organization').where(field).del();
    },
  },
  oneClickDeployment: {
    insert: async (
      data: Partial<OneClickDeploymentInitializer> & { resource_id: string }
    ): Promise<OneClickDeployment> => {
      const [row] = await db<OneClickDeployment>('OneClickDeployment')
        .insert({
          platform_id: DEFAULT_ONE_CLICK_PLATFORM_ID,
          tenant_id: null,
          user_id: null,
          deployed_at: new Date(),
          ...data,
        })
        .returning('*');
      return row!;
    },
    loadAll: async (
      field: OneClickDeploymentMutator = {}
    ): Promise<OneClickDeployment[]> => {
      return db<OneClickDeployment[]>('OneClickDeployment')
        .where(field)
        .select('*')
        .orderBy('deployed_at', 'desc');
    },
    deleteAll: async (): Promise<void> => {
      await db<OneClickDeployment>('OneClickDeployment').del();
    },
  },
  competitor: {
    create: async (
      data?: CompetitorMutator
    ): Promise<Competitor | undefined> => {
      const [competitor] = await db<Competitor>('Competitor')
        .insert({
          id: uuidv4() as CompetitorId,
          name: TEST_ORGANIZATIONS.FILIGRAN.NAME,
          tier: CompetitorTier.Tier1,
          domain: TEST_ORGANIZATIONS.FILIGRAN.DOMAINS.FIRST,
          ...data,
        })
        .returning('*');
      return competitor;
    },
    delete: async (field: CompetitorMutator) => {
      await db<Competitor>('Competitor').where(field).del();
    },
    load: async (field: CompetitorMutator): Promise<Competitor | undefined> => {
      return db<Competitor>('Competitor').where(field).select('*').first();
    },
  },
  epic: {
    create: async (data?: EpicMutator): Promise<Epic | undefined> => {
      const [epic] = await db<Epic>('Epic')
        .insert({
          id: uuidv4() as EpicId,
          title: 'Test Epic',
          short_description: 'Short desc',
          description: 'Long description for the epic',
          problem_to_solve: 'Problem to solve',
          proposed_solution: 'Proposed solution',
          expected_value: 'Expected value',
          active: true,
          products: [FiligranProduct.Opencti],
          timeline: Timeline.Now,
          ...data,
        })
        .returning('*');
      return epic;
    },
    delete: async (field: EpicMutator) => {
      await db<Epic>('Epic').where(field).del();
    },
    load: async (field: EpicMutator): Promise<Epic | undefined> => {
      return db<Epic>('Epic').where(field).select('*').first();
    },
  },
  useCase: {
    create: async (data: UseCaseInitializer): Promise<UseCase> => {
      const [useCase] = await db<UseCase>('UseCase')
        .insert(data)
        .returning('*');
      return useCase!;
    },
    delete: async (field: UseCaseMutator) => {
      await db<UseCase>('UseCase').where(field).del();
    },
    load: async (field: UseCaseMutator): Promise<UseCase | undefined> => {
      return db<UseCase>('UseCase').where(field).select('*').first();
    },
    loadAll: async (field: UseCaseMutator): Promise<UseCase[] | undefined> => {
      return db<UseCase[]>('UseCase').where(field).select('*');
    },
  },
  objectUseCase: {
    insert: async (
      data: ObjectUseCaseInitializer | ObjectUseCaseInitializer[]
    ): Promise<void> => {
      await db<ObjectUseCase>('Object_UseCase').insert(data);
    },
    delete: async (field: ObjectUseCaseMutator): Promise<void> => {
      await db<ObjectUseCase>('Object_UseCase').where(field).del();
    },
    load: async (field: ObjectUseCaseMutator): Promise<ObjectUseCase[]> => {
      return db<ObjectUseCase[]>('Object_UseCase').where(field).select('*');
    },
  },
  objectSolutionCategory: {
    delete: async (field: ObjectSolutionCategoryMutator): Promise<void> => {
      await db<ObjectSolutionCategory>('Object_SolutionCategory')
        .where(field)
        .del();
    },
    load: async (
      field: ObjectSolutionCategoryMutator
    ): Promise<ObjectSolutionCategory[]> => {
      return db<ObjectSolutionCategory[]>('Object_SolutionCategory')
        .where(field)
        .select('*');
    },
  },
  manifestRebuildQueue: {
    create: async (
      data?: Partial<ManifestRebuildQueueInitializer>
    ): Promise<ManifestRebuildQueue> => {
      const [row] = await db<ManifestRebuildQueue>('ManifestRebuildQueue')
        .insert({
          id: uuidv4() as ManifestRebuildQueueId,
          product: PlatformIdentifier.Opencti,
          version: '6.4.0',
          type: ManifestType.Connector,
          status: ManifestRebuildQueueStatus.Pending,
          ...data,
        })
        .returning('*');
      return row!;
    },
    delete: async (field: ManifestRebuildQueueMutator) => {
      await db<ManifestRebuildQueue>('ManifestRebuildQueue').where(field).del();
    },
    load: async (
      field: ManifestRebuildQueueMutator
    ): Promise<ManifestRebuildQueue | undefined> => {
      return db<ManifestRebuildQueue>('ManifestRebuildQueue')
        .where(field)
        .select('*')
        .first();
    },
    loadAll: async (
      field: ManifestRebuildQueueMutator
    ): Promise<ManifestRebuildQueue[]> => {
      return db<ManifestRebuildQueue[]>('ManifestRebuildQueue')
        .where(field)
        .select('*');
    },
  },
  manifest: {
    create: async (data?: Partial<ManifestInitializer>): Promise<Manifest> => {
      const version = data?.version ?? '6.4.0';
      const [row] = await db<Manifest>('Manifest')
        .insert({
          id: uuidv4() as ManifestId,
          product: FiligranProduct.Opencti,
          version,
          version_padded:
            ManifestFragmentHelper.validateAndFormatManifestVersion(version),
          type: ManifestType.Connector,
          name: 'test-manifest',
          ...data,
        })
        .returning('*');
      return row!;
    },
    loadAll: async (field: ManifestMutator): Promise<Manifest[]> => {
      return db<Manifest[]>('Manifest').where(field).select('*');
    },
    load: async (field: ManifestMutator): Promise<Manifest | undefined> => {
      return db<Manifest>('Manifest').where(field).select('*').first();
    },
    delete: async (field: ManifestMutator): Promise<void> => {
      await db<Manifest>('Manifest').where(field).del();
    },
  },
  votingRound: {
    create: async (
      data: Partial<VotingRoundInitializer> & {
        service_instance_id: ServiceInstanceId;
      }
    ): Promise<VotingRound> => {
      const [votingRound] = await db<VotingRound>('VotingRound')
        .insert({
          id: uuidv4() as VotingRoundId,
          name: `test-voting-round-${uuidv4()}`,
          status: VotingRoundStatus.Draft,
          created_at: new Date(),
          ...data,
        })
        .returning('*');
      return votingRound!;
    },
    load: async (
      field: VotingRoundMutator
    ): Promise<VotingRound | undefined> => {
      return db<VotingRound>('VotingRound').where(field).select('*').first();
    },
    delete: async (field: VotingRoundMutator): Promise<void> => {
      await db<VotingRound>('VotingRound').where(field).del();
    },
  },
  votableFeature: {
    create: async (
      data: Partial<VotableFeatureInitializer> & {
        voting_round_id: VotingRoundId;
      }
    ): Promise<VotableFeature> => {
      const [feature] = await db<VotableFeature>('VotableFeature')
        .insert({
          id: uuidv4() as VotableFeatureId,
          title: `test-feature-${uuidv4()}`,
          short_description: 'Short',
          description: 'Long',
          product: FiligranProduct.Opencti,
          position: 0,
          active: true,
          created_at: new Date(),
          ...data,
        })
        .returning('*');
      return feature!;
    },
    loadAll: async (
      field: VotableFeatureMutator
    ): Promise<VotableFeature[]> => {
      return db<VotableFeature[]>('VotableFeature').where(field).select('*');
    },
  },
  productRelease: {
    create: async (
      data?: ProductReleaseInitializer
    ): Promise<ProductRelease> => {
      const [productRelease] = await db<ProductRelease>('ProductRelease')
        .insert({ ...data })
        .returning('*');
      return productRelease!;
    },
    delete: async (field: ProductReleaseMutator): Promise<void> => {
      await db<ProductRelease>('ProductRelease').where(field).del();
    },
  },
  productReleaseSection: {
    create: async (
      data: Partial<ProductReleaseSectionInitializer> &
        Pick<ProductReleaseSectionInitializer, 'product_release_id'>
    ): Promise<ProductReleaseSection> => {
      const [section] = await db<ProductReleaseSection>('ProductReleaseSection')
        .insert({ product: FiligranProduct.Opencti, ...data })
        .returning('*');
      return section!;
    },
    loadAll: async (
      field: ProductReleaseSectionMutator
    ): Promise<ProductReleaseSection[]> => {
      return db<ProductReleaseSection[]>('ProductReleaseSection')
        .where(field)
        .select('*');
    },
  },
  productReleaseSectionEpic: {
    create: async (
      data: ProductReleaseSectionEpicInitializer
    ): Promise<void> => {
      await db<ProductReleaseSectionEpic>('ProductReleaseSection_Epic').insert(
        data
      );
    },
    loadAll: async (
      field: ProductReleaseSectionEpicMutator
    ): Promise<ProductReleaseSectionEpic[]> => {
      return db<ProductReleaseSectionEpic[]>('ProductReleaseSection_Epic')
        .where(field)
        .select('*');
    },
  },
  productReleaseSectionProductVersion: {
    create: async (
      data: ProductReleaseSectionProductVersionInitializer
    ): Promise<void> => {
      await db<ProductReleaseSectionProductVersion>(
        'ProductReleaseSection_ProductVersion'
      ).insert(data);
    },
    loadAll: async (
      field: ProductReleaseSectionProductVersionMutator
    ): Promise<ProductReleaseSectionProductVersion[]> => {
      return db<ProductReleaseSectionProductVersion[]>(
        'ProductReleaseSection_ProductVersion'
      )
        .where(field)
        .select('*');
    },
  },
  productReleaseDocument: {
    create: async (
      data: ProductReleaseDocumentInitializer
    ): Promise<ProductReleaseDocument> => {
      const [link] = await db<ProductReleaseDocument>('ProductRelease_Document')
        .insert(data)
        .returning('*');
      return link!;
    },
    loadAll: (
      field: ProductReleaseDocumentMutator
    ): Promise<ProductReleaseDocument[]> =>
      db<ProductReleaseDocument[]>('ProductRelease_Document')
        .where(field)
        .select('*'),
  },
  productReleaseSectionDocument: {
    create: async (
      data: ProductReleaseSectionDocumentInitializer
    ): Promise<ProductReleaseSectionDocument> => {
      const [link] = await db<ProductReleaseSectionDocument>(
        'ProductReleaseSection_Document'
      )
        .insert(data)
        .returning('*');
      return link!;
    },
    loadAll: (
      field: ProductReleaseSectionDocumentMutator
    ): Promise<ProductReleaseSectionDocument[]> =>
      db<ProductReleaseSectionDocument[]>('ProductReleaseSection_Document')
        .where(field)
        .select('*'),
  },
  productReleaseImage: {
    create: async (
      owner:
        | { product_release_id: ProductReleaseId }
        | { product_release_section_id: ProductReleaseSectionId },
      data?: DocumentMutator
    ): Promise<Document> => {
      const image = await TestDocumentHelper.document.create({
        type: PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
        mime_type: 'image/png',
        minio_name: `product-release-image-${uuidv4()}`,
        service_instance_id: XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID,
        ...data,
      });
      if ('product_release_id' in owner) {
        await TestHelper.productReleaseDocument.create({
          ...owner,
          document_id: image.id,
        });
      } else {
        await TestHelper.productReleaseSectionDocument.create({
          ...owner,
          document_id: image.id,
        });
      }
      return image;
    },
  },
  featureVote: {
    create: async (data: FeatureVoteInitializer): Promise<void> => {
      await db<FeatureVote>('FeatureVote').insert(data);
    },
    loadAll: async (field: FeatureVoteMutator): Promise<FeatureVote[]> => {
      return db<FeatureVote[]>('FeatureVote').where(field).select('*');
    },
  },
  manifestDocument: {
    loadAll: async (
      field: ManifestDocumentMutator
    ): Promise<ManifestDocument[]> => {
      return db<ManifestDocument[]>('Manifest_Document')
        .where(field)
        .select('*');
    },
    delete: async (field: ManifestDocumentMutator): Promise<void> => {
      await db<ManifestDocument>('Manifest_Document').where(field).del();
    },
  },
  productVersion: {
    create: async (
      data?: Partial<ProductVersionInitializer>
    ): Promise<ProductVersion> => {
      const version = data?.version ?? '6.4.0';
      const [row] = await db<ProductVersion>('ProductVersion')
        .insert({
          id: uuidv4() as ProductVersionId,
          product: FiligranProduct.Opencti,
          version,
          version_padded:
            ManifestFragmentHelper.validateAndFormatManifestVersion(version),
          ...data,
        })
        .returning('*');
      return row!;
    },
    loadAll: async (
      field: ProductVersionMutator
    ): Promise<ProductVersion[]> => {
      return db<ProductVersion[]>('ProductVersion').where(field).select('*');
    },
    load: async (
      field: ProductVersionMutator
    ): Promise<ProductVersion | undefined> => {
      return db<ProductVersion>('ProductVersion')
        .where(field)
        .select('*')
        .first();
    },
    delete: async (field: ProductVersionMutator): Promise<void> => {
      await db<ProductVersion>('ProductVersion').where(field).del();
    },
  },
};
