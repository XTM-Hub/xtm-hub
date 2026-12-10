import { v4 as uuidv4 } from 'uuid';
import { describe, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  FiligranProduct,
  OrderingMode,
  SolutionCategoryOrdering,
} from '../../__generated__/resolvers-types';
import { solutionCategoryApp } from './solution-category.app';
import { solutionCategoryDomain } from './solution-category.domain';

// The matrix spies on the guarded function after prepare(), so fixtures made here are not counted
const createSolutionCategory = () =>
  solutionCategoryDomain.insertSolutionCategory({
    name: `access-matrix-${uuidv4()}`,
    product: [FiligranProduct.Opencti],
  });

describe('solutionCategories query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query ($searchTerm: String) {
      solutionCategories(
        first: 10
        orderBy: ${SolutionCategoryOrdering.Name}
        orderMode: ${OrderingMode.Asc}
        searchTerm: $searchTerm
      ) {
        totalCount
        edges { node { name } }
      }
    }`,
    guarded: () => vi.spyOn(solutionCategoryDomain, 'loadSolutionCategories'),
    expected: TestHelper.expectedAccess.PUBLIC,
    prepare: async () => {
      const category = await createSolutionCategory();
      return {
        variables: { searchTerm: category.name },
        expectedData: {
          solutionCategories: {
            totalCount: 1,
            edges: [{ node: { name: category.name } }],
          },
        },
        cleanup: async () => {
          await solutionCategoryDomain.deleteSolutionCategory({
            id: category.id,
          });
        },
      };
    },
  });
});

describe('addSolutionCategory mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: AddSolutionCategoryInput!) {
      addSolutionCategory(input: $input) { name product }
    }`,
    guarded: () => vi.spyOn(solutionCategoryDomain, 'insertSolutionCategory'),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: () => {
      const name = `access-matrix-add-${uuidv4()}`;
      return Promise.resolve({
        variables: { input: { name, product: [FiligranProduct.Opencti] } },
        expectedData: {
          addSolutionCategory: { name, product: [FiligranProduct.Opencti] },
        },
        cleanup: async () => {
          await solutionCategoryDomain.deleteSolutionCategory({ name });
        },
      });
    },
  });
});

describe('editSolutionCategory mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($id: ID!, $input: EditSolutionCategoryInput!) {
      editSolutionCategory(id: $id, input: $input) { name }
    }`,
    guarded: () => vi.spyOn(solutionCategoryApp, 'editSolutionCategoryById'),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: async () => {
      const category = await createSolutionCategory();
      const name = `access-matrix-edit-${uuidv4()}`;
      return {
        variables: { id: category.id, input: { name } },
        expectedData: { editSolutionCategory: { name } },
        cleanup: async () => {
          await solutionCategoryDomain.deleteSolutionCategory({
            id: category.id,
          });
        },
      };
    },
  });
});

describe('deleteSolutionCategory mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($id: ID!) {
      deleteSolutionCategory(id: $id) { name }
    }`,
    guarded: () => vi.spyOn(solutionCategoryApp, 'deleteSolutionCategoryBy'),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: async () => {
      const category = await createSolutionCategory();
      return {
        variables: { id: category.id },
        expectedData: { deleteSolutionCategory: { name: category.name } },
        cleanup: async () => {
          await solutionCategoryDomain.deleteSolutionCategory({
            id: category.id,
          });
        },
      };
    },
  });
});
