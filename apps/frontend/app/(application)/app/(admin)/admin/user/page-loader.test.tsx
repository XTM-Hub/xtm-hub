import testRender from '@/utils/test/test-render';
import { describe, expect, it, vi } from 'vitest';
import PageLoader from './page-loader';

vi.mock('@/components/admin/user/UserListPage', () => ({
  __esModule: true,
  default: () => <div>UserListPage</div>,
}));

describe('Admin users page loader', () => {
  it('should mask the page from Clarity recordings', () => {
    // Given / When
    const { container } = testRender(<PageLoader />);

    // Then
    expect(
      container.querySelector('[data-clarity-mask="true"]')
    ).toBeInTheDocument();
  });
});
