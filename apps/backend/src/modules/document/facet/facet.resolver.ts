import {
  QueryResolvers,
  Resolvers,
} from '../../../__generated__/resolvers-types';
import { Public } from '../../../security/guarded/guarded.decorator';
import { UnknownErrorCode } from '../../../utils/error/error.code';
import { mapToGraphQLError } from '../../../utils/error/error.mapping';
import { FacetApp } from './facet.app';

class FacetQueries {
  @Public()
  static readonly documentFacets: NonNullable<
    QueryResolvers['documentFacets']
  > = async (_, { input }) => {
    try {
      return await FacetApp.loadDocumentFacets(input);
    } catch (error) {
      throw mapToGraphQLError(error, UnknownErrorCode.ListFacetError);
    }
  };
}

const resolvers: Resolvers = {
  Query: { ...FacetQueries },
  Mutation: {},
};

export default resolvers;
