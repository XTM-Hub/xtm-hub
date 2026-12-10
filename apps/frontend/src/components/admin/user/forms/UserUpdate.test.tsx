import { EditUser } from '@/components/admin/user/forms/UserUpdate';
import { type UsersListUser } from '@/components/admin/user/user-list.types';
import testRender from '@/utils/test/test-render';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/components/admin/user/forms/UserUpdateForm', () => ({
  UserUpdateForm: () => <div>UserUpdateForm</div>,
}));
vi.mock('@/components/admin/user/forms/admin/AdminUserUpdateForm', () => ({
  AdminUserUpdateForm: () => <div>AdminUserUpdateForm</div>,
}));

const USER = {
  id: 'user-id',
  email: 'member@filigran.io',
  first_name: 'Marc',
  last_name: 'Member',
} as UsersListUser;

describe('EditUser', () => {
  it('should mask the opened sheet from Clarity recordings', () => {
    // Given / When
    testRender(
      <EditUser
        user={USER}
        defaultStateOpen
      />
    );

    // Then
    expect(screen.getByRole('dialog')).toHaveAttribute(
      'data-clarity-mask',
      'true'
    );
  });
});
