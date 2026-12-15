import { EditOrganization } from '@/components/organization/EditOrganization';
import testRender from '@/utils/test/test-render';
import { OrganizationItemFragment } from '@graphql/generated';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const TITLE = 'OrganizationForm.EditOrganization';

const ORGANIZATION: OrganizationItemFragment = {
  id: 'organization-id',
  name: 'Filigran',
  domains: ['filigran.io'],
  personal_space: false,
};

describe('EditOrganization', () => {
  it('should close the panel and then call onClose once when Escape is pressed on an untouched form', async () => {
    // Given
    const onClose = vi.fn();
    const { user } = testRender(
      <EditOrganization
        organization={ORGANIZATION}
        onClose={onClose}
      />
    );
    expect(screen.getByRole('dialog', { name: TITLE })).toBeInTheDocument();

    // When
    await user.keyboard('{Escape}');

    // Then
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(
      screen.queryByRole('dialog', { name: TITLE })
    ).not.toBeInTheDocument();
  });
});
