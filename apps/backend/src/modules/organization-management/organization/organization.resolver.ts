import { Resolvers } from '../../../__generated__/resolvers-types';
import { OrganizationId } from '../../../model/kanel/public/Organization';
import { ROLE_REQUIREMENTS_NOT_MET_MESSAGE } from '../../../security/directive-graphql/directive.model';
import { getErrorMessage } from '../../../utils/error/error-guard.util';
import { UnknownErrorCode } from '../../../utils/error/error.code';
import { mapToGraphQLError } from '../../../utils/error/error.mapping';
import {
  ForbiddenAccess,
  StillReferencedError,
} from '../../../utils/error/error.util';
import { createRelayIdScalar } from '../../../utils/scalar.util';
import { UserDomain } from '../user/user-domain/user.domain';
import { OrganizationApp } from './organization.app';
import { OrganizationDomain } from './organization.domain';

const resolvers: Resolvers = {
  OrganizationId: createRelayIdScalar<OrganizationId>('Organization'),
  Organization: {
    administrator_emails: async ({ id }, _, context) =>
      context.dataLoaders.organization.administratorEmailsByOrganizationIdLoader.load(
        id as OrganizationId
      ),
    members_count: async ({ id }, _, context) =>
      context.dataLoaders.organization.membersCountByOrganizationIdLoader.load(
        id as OrganizationId
      ),
  },
  OrganizationMember: {
    // Refused like a field under @auth (createSecureFieldResolver in directive.resolver.ts): null and a ForbiddenAccess
    // error, the rest of the query is still returned
    status: async ({ status, canReadStatus }) => {
      if (!(await canReadStatus())) {
        throw ForbiddenAccess(ROLE_REQUIREMENTS_NOT_MET_MESSAGE);
      }
      return status;
    },
  },
  Query: {
    organization: async (_, { id }) =>
      OrganizationDomain.loadFirstProfessionalOrganizationBy({
        id: id as OrganizationId,
      }),
    organizations: async (_, opts) => {
      return OrganizationDomain.loadOrganizations(opts);
    },
    // The caller's organizations, read like User.organizations: an API token lists its own only
    userOrganizations: async (_, __, context) =>
      UserDomain.getOrganizations(context.user.id),
    organizationMembers: async (_, { organizationId, ...args }) => {
      try {
        return await OrganizationApp.loadOrganizationMembers(
          organizationId,
          args
        );
      } catch (error) {
        throw mapToGraphQLError(error);
      }
    },
  },
  Mutation: {
    addOrganization: async (_, { input }) => {
      try {
        return await OrganizationApp.createOrganization(input);
      } catch (error) {
        throw mapToGraphQLError(error, UnknownErrorCode.AddOrganizationError);
      }
    },
    editOrganization: async (_, { id, input }) => {
      try {
        return await OrganizationApp.updateOrganization(
          id as OrganizationId,
          input
        );
      } catch (error) {
        throw mapToGraphQLError(error, UnknownErrorCode.EditOrganizationError);
      }
    },
    deleteOrganization: async (_, { id }) => {
      try {
        return await OrganizationApp.deleteOrganization(id as OrganizationId);
      } catch (error) {
        const errorMessage = getErrorMessage(error);
        if (errorMessage.includes('STILL_IN_ORGANIZATION')) {
          throw StillReferencedError(errorMessage);
        }

        throw mapToGraphQLError(
          error,
          UnknownErrorCode.DeleteOrganizationError
        );
      }
    },
  },
};

export default resolvers;
