import ConnectFromHubForm, {
  CONNECTABLE_PRODUCTS,
} from '@/components/registration/registerFromHub/ConnectFromHubForm';
import testRender from '@/utils/test/test-render';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const SUBMITTED_PRODUCTS: [CONNECTABLE_PRODUCTS, string][] = [
  [CONNECTABLE_PRODUCTS.OpenAEV, 'https://openaev.example.com'],
  [CONNECTABLE_PRODUCTS.XtmOne, 'https://xtmone.example.com'],
];

describe('ConnectFromHubForm', () => {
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
      const productSelect = document.querySelector(
        'select[name="product"]'
      ) as HTMLSelectElement | null;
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
