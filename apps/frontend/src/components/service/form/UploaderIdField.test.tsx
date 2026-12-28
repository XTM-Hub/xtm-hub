import testRender from '@/utils/test/test-render';
import { DocumentItemFragment } from '@graphql/generated';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ServiceFormUploaderIdField } from './UploaderIdField';

const mocks = vi.hoisted(() => ({ selectUsers: vi.fn() }));

vi.mock('@/components/ui/SelectUsers', () => ({
  default: (props: unknown) => {
    mocks.selectUsers(props);
    return null;
  },
}));

vi.mock('@/components/ui/form', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/components/ui/form')>()),
  useFormField: () => ({ error: undefined }),
}));

const ME = { id: 'me', email: 'me@example.test' };
const field = { value: 'user-1', onChange: vi.fn() } as never;

const renderedDefaultUser = (
  uploader?: Partial<NonNullable<DocumentItemFragment['uploader']>>
) => {
  testRender(
    <ServiceFormUploaderIdField
      field={field}
      document={uploader && ({ uploader } as DocumentItemFragment)}
    />,
    { me: ME }
  );
  return mocks.selectUsers.mock.lastCall?.[0].defaultUser;
};

describe('ServiceFormUploaderIdField', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each`
    description                    | uploader                                                                              | label
    ${'the email of the author'}   | ${{ id: 'user-1', email: 'jane@example.test', first_name: 'jane', last_name: 'doe' }} | ${'jane@example.test'}
    ${'the name without email'}    | ${{ id: 'user-1', email: null, first_name: 'jane', last_name: 'doe' }}                | ${'Jane Doe'}
    ${'a neutral label otherwise'} | ${{ id: 'user-1', email: null, first_name: null, last_name: null }}                   | ${'UserDisplay.UnnamedUser'}
  `('should label the author with $description', ({ uploader, label }) => {
    expect(renderedDefaultUser(uploader)).toEqual({ value: 'user-1', label });
  });

  it('should propose the current user for a new resource', () => {
    expect(renderedDefaultUser()).toEqual({ value: ME.id, label: ME.email });
  });
});
