import ConnectFromHubForm, {
  CONNECTABLE_PRODUCTS,
} from '@/components/registration/registerFromHub/ConnectFromHubForm';
import testRender from '@/utils/test/test-render';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockTranslate } = vi.hoisted(() => ({
  mockTranslate: vi.fn((key: string, values?: { version: string }) =>
    values ? `${key} ${values.version}` : key
  ),
}));

// The global mock drops the values: keep them to tell the versions apart.
vi.mock('@/hooks/use-translate', () => ({
  useTranslate: () => mockTranslate,
}));

const SUBMITTED_PRODUCTS: [CONNECTABLE_PRODUCTS, string][] = [
  [CONNECTABLE_PRODUCTS.OpenAEV, 'https://openaev.example.com'],
  [CONNECTABLE_PRODUCTS.XtmOne, 'https://xtmone.example.com'],
];

const MINIMUM_VERSIONS: [CONNECTABLE_PRODUCTS, string][] = [
  [CONNECTABLE_PRODUCTS.OpenCTI, '7.260728.0'],
  [CONNECTABLE_PRODUCTS.OpenAEV, '3.260729.0'],
  [CONNECTABLE_PRODUCTS.XtmOne, '1.261228.0'],
];

describe('ConnectFromHubForm', () => {
  beforeEach(() => {
    mockTranslate.mockClear();
  });

  it('should show no minimum version when no product is selected', () => {
    // Given / When
    testRender(<ConnectFromHubForm onSubmit={vi.fn()} />);

    // Then
    expect(
      screen.queryByText(/Register\.ConnectFromHub\.MinimumVersionRequired/)
    ).not.toBeInTheDocument();
    expect(mockTranslate).not.toHaveBeenCalledWith(
      'Register.ConnectFromHub.MinimumVersionRequired',
      expect.anything()
    );
  });

  it.each(MINIMUM_VERSIONS)(
    'should show the minimum version when the user selects %s',
    (product, version) => {
      // Given
      testRender(<ConnectFromHubForm onSubmit={vi.fn()} />);

      // When
      fireEvent.change(document.querySelector('select[name="product"]')!, {
        target: { value: product },
      });

      // Then
      expect(
        screen.getByText(
          `Register.ConnectFromHub.MinimumVersionRequired ${version}`
        )
      ).toBeInTheDocument();
    }
  );

  it('renders product combobox and url input', () => {
    testRender(<ConnectFromHubForm onSubmit={vi.fn()} />);

    expect(screen.getByRole('combobox')).toHaveTextContent(
      CONNECTABLE_PRODUCTS.OpenCTI
    );
    expect(
      screen.getByPlaceholderText('Register.Details.ProductURL')
    ).toBeInTheDocument();
  });

  it.each(SUBMITTED_PRODUCTS)(
    'should submit the product and its URL when the user selects %s',
    async (product, productUrl) => {
      // Given
      const onSubmit = vi.fn();
      const { user } = testRender(<ConnectFromHubForm onSubmit={onSubmit} />);
      const productSelect = document.querySelector('select[name="product"]');
      expect(productSelect).not.toBeNull();

      // When
      fireEvent.change(productSelect!, { target: { value: product } });
      await user.type(
        screen.getByPlaceholderText('Register.Details.ProductURL'),
        productUrl
      );
      await user.click(screen.getByRole('button', { name: 'Utils.Continue' }));

      // Then
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
        expect(onSubmit.mock.calls[0]?.[0]).toEqual({ product, productUrl });
      });
    }
  );
});
