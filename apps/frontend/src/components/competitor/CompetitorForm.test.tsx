import CompetitorForm from '@/components/competitor/CompetitorForm';
import { SheetWithPreventingDialog } from '@/components/ui/SheetWithPreventingDialog';
import testRender from '@/utils/test/test-render';
import { screen } from '@testing-library/react';

describe('CompetitorForm', () => {
  describe('domain field validation', () => {
    const mockHandleSubmit = vi.fn();

    beforeEach(() => {
      vi.clearAllMocks();
    });

    const renderAndSubmit = async (domainValue: string) => {
      const { user } = testRender(
        <SheetWithPreventingDialog
          open
          setOpen={vi.fn()}
          title="Competitor">
          <CompetitorForm handleSubmit={mockHandleSubmit} />
        </SheetWithPreventingDialog>
      );

      await user.type(
        screen.getByLabelText(/CompetitorForm.Name/i),
        'Acme Corp'
      );
      await user.type(
        screen.getByLabelText(/CompetitorForm.Domain/i),
        domainValue
      );
      await user.click(
        screen.getByRole('button', { name: 'CompetitorForm.AddButton' })
      );
    };

    it.each([['example.com'], ['my-company.io'], ['sub.example.co.uk']])(
      'should accept valid domain "%s"',
      async (domain) => {
        await renderAndSubmit(domain);
        expect(mockHandleSubmit).toHaveBeenCalledWith(
          expect.objectContaining({ domain })
        );
      }
    );

    it.each([
      ['https://example.com'],
      ['http://example.com'],
      ['example.com/path'],
      ['example'],
    ])('should reject invalid domain "%s"', async (domain) => {
      await renderAndSubmit(domain);
      expect(mockHandleSubmit).not.toHaveBeenCalled();
      expect(
        await screen.findByText(
          'Domain must be a valid mail domain (e.g. example.com).'
        )
      ).toBeInTheDocument();
    });
  });
});
