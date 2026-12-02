'use client';

import { toRoleBadges } from '@/components/organization/members/organization-members-list.utils';
import BadgeOverflowCounter from '@/components/ui/BadgeOverflowCounter';
import { UseTranslationsProps } from '@/i18n/config';
import { OrganizationCapability } from '@graphql/generated';
import { ColumnDef } from '@tanstack/react-table';

// Structural type, so the builder serves both the organization members and the users queries
type OrganizationMembersListItem = {
  email: string;
  first_name: string | null;
  last_name: string | null;
};

export const buildOrganizationMembersListColumns = <
  T extends OrganizationMembersListItem,
>(params: {
  t: UseTranslationsProps;
  getCapabilities: (row: T) => ReadonlyArray<OrganizationCapability>;
}): ColumnDef<T>[] => {
  const { t, getCapabilities } = params;

  return [
    {
      id: 'email',
      accessorFn: (row) => row.email,
      // -1: the email takes what the other columns leave, so it stays readable
      size: -1,
      header: t('UserListPage.Email'),
      cell: ({ row }) => <span className="truncate">{row.original.email}</span>,
    },
    {
      id: 'first_name',
      accessorFn: (row) => row.first_name,
      header: t('UserListPage.FirstName'),
      cell: ({ row }) => (
        <span className="truncate">{row.original.first_name}</span>
      ),
    },
    {
      id: 'last_name',
      accessorFn: (row) => row.last_name,
      header: t('UserListPage.LastName'),
      cell: ({ row }) => (
        <span className="truncate">{row.original.last_name}</span>
      ),
    },
    {
      id: 'roles',
      accessorFn: getCapabilities,
      header: t('UserListPage.Roles'),
      // Neither the users query nor the members query can order by role
      enableSorting: false,
      cell: ({ row }) => (
        <BadgeOverflowCounter
          badges={toRoleBadges(
            getCapabilities(row.original),
            t('UserListPage.Member')
          )}
        />
      ),
    },
  ];
};
