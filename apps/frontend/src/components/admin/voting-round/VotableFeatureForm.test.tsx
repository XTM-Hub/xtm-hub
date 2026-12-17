import VotableFeatureForm from '@/components/admin/voting-round/VotableFeatureForm';
import { createRenderInSheet } from '@/utils/test/render-in-sheet';
import { FiligranProduct } from '@graphql/generated';
import { screen, waitFor } from '@testing-library/react';

const renderInSheet = createRenderInSheet('VotableFeature');

vi.mock('@/components/admin/use-case/use-use-cases', () => ({
  useUseCases: () => [
    { id: 'use-case-1', name: 'Threat hunting', color: '#001122' },
  ],
}));

const buildFeature = () => ({
  id: 'feature-1',
  title: 'AI-powered report triage',
  short_description: 'Automatically extract entities.',
  description: 'Long **markdown** description',
  product: FiligranProduct.Opencti,
  use_cases: [{ id: 'use-case-1', name: 'Threat hunting' }],
  illustration_document_id: 'document-1',
  position: 2,
  active: true,
});

describe('VotableFeatureForm', () => {
  describe('product field', () => {
    it('should only offer the votable products when picking the product of a feature', async () => {
      // Given
      const { user } = renderInSheet(
        <VotableFeatureForm
          serviceInstanceId="instance-1"
          handleSubmit={vi.fn()}
        />
      );

      // When
      await user.click(
        screen.getByRole('combobox', { name: 'VotingRound.Feature.Product' })
      );

      // Then
      expect(
        screen.getAllByRole('option').map((option) => option.textContent)
      ).toEqual(['OPENCTI', 'OPENAEV', 'XTMONE', 'XTMHUB']);
    });
  });

  describe('product and use cases fields', () => {
    it('should clear the selected use cases when the admin picks another product', async () => {
      // Given
      const handleSubmit = vi.fn();
      const { user } = renderInSheet(
        <VotableFeatureForm
          feature={buildFeature()}
          serviceInstanceId="instance-1"
          handleDelete={vi.fn()}
          handleSubmit={handleSubmit}
        />
      );

      // When
      await user.click(
        screen.getByRole('combobox', { name: 'VotingRound.Feature.Product' })
      );
      await user.click(
        await screen.findByRole('option', {
          name: FiligranProduct.Openaev.toUpperCase(),
        })
      );
      await user.click(screen.getByRole('button', { name: 'Utils.Validate' }));

      // Then
      await waitFor(() =>
        expect(handleSubmit).toHaveBeenCalledWith(
          expect.objectContaining({
            product: FiligranProduct.Openaev,
            use_case_ids: [],
          }),
          expect.anything()
        )
      );
    });
  });

  describe('illustration field', () => {
    it('should preview the current illustration and hide it once removed', async () => {
      const { user } = renderInSheet(
        <VotableFeatureForm
          feature={buildFeature()}
          serviceInstanceId="instance-1"
          handleDelete={vi.fn()}
          handleSubmit={vi.fn()}
        />
      );

      const removeButton = screen.getByRole('button', {
        name: 'VotingRound.Feature.RemoveIllustration',
      });
      expect(removeButton).toBeInTheDocument();

      await user.click(removeButton);

      expect(
        screen.queryByRole('button', {
          name: 'VotingRound.Feature.RemoveIllustration',
        })
      ).not.toBeInTheDocument();
    });

    it('should submit the uploaded illustration', async () => {
      // Given
      const handleSubmit = vi.fn();
      const file = new File(['image'], 'illustration.png', {
        type: 'image/png',
      });
      const { user } = renderInSheet(
        <VotableFeatureForm
          feature={buildFeature()}
          serviceInstanceId="instance-1"
          handleDelete={vi.fn()}
          handleSubmit={handleSubmit}
        />
      );

      // When
      await user.upload(
        screen.getByLabelText('VotingRound.Feature.Illustration', {
          selector: 'input',
        }),
        file
      );
      await user.click(screen.getByRole('button', { name: 'Utils.Validate' }));

      // Then
      await waitFor(() => expect(handleSubmit).toHaveBeenCalledTimes(1));
      const [{ illustration_document }] = handleSubmit.mock.calls[0];
      expect(illustration_document).toHaveLength(1);
      expect(illustration_document[0]).toBe(file);
    });

    it('should not show the remove button when there is no illustration', () => {
      renderInSheet(
        <VotableFeatureForm
          serviceInstanceId="instance-1"
          handleSubmit={vi.fn()}
        />
      );

      expect(
        screen.queryByRole('button', {
          name: 'VotingRound.Feature.RemoveIllustration',
        })
      ).not.toBeInTheDocument();
    });
  });

  describe('description field', () => {
    const DESCRIPTION_ERROR = 'VotingRound.Feature.Error.Description';
    const getDescription = () =>
      screen.getByRole('textbox', { name: 'VotingRound.Feature.Description' });

    it('should load the markdown of an edited feature into the field', () => {
      // Given / When
      renderInSheet(
        <VotableFeatureForm
          feature={buildFeature()}
          serviceInstanceId="instance-1"
          onClose={vi.fn()}
          handleDelete={vi.fn()}
          handleSubmit={vi.fn()}
        />
      );

      // Then
      expect(getDescription()).toHaveValue('Long **markdown** description');
    });

    it('should submit the typed description', async () => {
      // Given
      const handleSubmit = vi.fn();
      const { user } = renderInSheet(
        <VotableFeatureForm
          feature={{ ...buildFeature(), description: '' }}
          serviceInstanceId="instance-1"
          onClose={vi.fn()}
          handleDelete={vi.fn()}
          handleSubmit={handleSubmit}
        />
      );

      // When
      await user.type(getDescription(), 'A new description');
      await user.click(screen.getByRole('button', { name: 'Utils.Validate' }));

      // Then
      await waitFor(() =>
        expect(handleSubmit).toHaveBeenCalledWith(
          expect.objectContaining({ description: 'A new description' }),
          expect.anything()
        )
      );
    });

    it.each([
      ['empty', ''],
      ['one character long', 'a'],
    ])(
      'should block the submit and show the error when the description is %s',
      async (_context, description) => {
        // Given
        const handleSubmit = vi.fn();
        const { user } = renderInSheet(
          <VotableFeatureForm
            feature={{ ...buildFeature(), description: 'Valid description' }}
            serviceInstanceId="instance-1"
            onClose={vi.fn()}
            handleDelete={vi.fn()}
            handleSubmit={handleSubmit}
          />
        );

        // When
        await user.clear(getDescription());
        if (description) {
          await user.type(getDescription(), description);
        }
        await user.click(
          screen.getByRole('button', { name: 'Utils.Validate' })
        );

        // Then
        expect(await screen.findByText(DESCRIPTION_ERROR)).toBeInTheDocument();
        expect(getDescription()).toBeInvalid();
        expect(handleSubmit).not.toHaveBeenCalled();
      }
    );

    it('should keep the error visible when the invalid description is submitted from the preview', async () => {
      // Given
      const { user } = renderInSheet(
        <VotableFeatureForm
          feature={{ ...buildFeature(), description: 'Valid description' }}
          serviceInstanceId="instance-1"
          onClose={vi.fn()}
          handleDelete={vi.fn()}
          handleSubmit={vi.fn()}
        />
      );
      await user.clear(getDescription());
      await user.click(
        screen.getByRole('radio', {
          name: 'DesignSystem.MarkdownField.Preview',
        })
      );

      // When
      await user.click(screen.getByRole('button', { name: 'Utils.Validate' }));

      // Then
      expect(await screen.findByText(DESCRIPTION_ERROR)).toBeInTheDocument();
    });

    it('should preview the markdown with the Hub renderer and keep the value when going back to write', async () => {
      // Given
      const { user } = renderInSheet(
        <VotableFeatureForm
          feature={{ ...buildFeature(), description: '# Title\n\n**x**' }}
          serviceInstanceId="instance-1"
          onClose={vi.fn()}
          handleDelete={vi.fn()}
          handleSubmit={vi.fn()}
        />
      );

      // When
      await user.click(
        screen.getByRole('radio', {
          name: 'DesignSystem.MarkdownField.Preview',
        })
      );

      // Then
      expect(
        screen.getByRole('heading', { level: 1, name: 'Title' })
      ).toBeInTheDocument();
      expect(screen.getByText('x').tagName).toBe('STRONG');

      // When
      await user.click(
        screen.getByRole('radio', { name: 'DesignSystem.MarkdownField.Write' })
      );

      // Then
      expect(getDescription()).toHaveValue('# Title\n\n**x**');
    });
  });

  describe('actions', () => {
    it('should prefill the edited feature values', () => {
      renderInSheet(
        <VotableFeatureForm
          feature={buildFeature()}
          serviceInstanceId="instance-1"
          handleDelete={vi.fn()}
          handleSubmit={vi.fn()}
        />
      );

      expect(
        screen.getByDisplayValue('AI-powered report triage')
      ).toBeInTheDocument();
      expect(screen.getByDisplayValue('2')).toBeInTheDocument();
      expect(screen.getByLabelText('VotingRound.Feature.Active')).toBeChecked();
    });

    it('should close the panel when cancelling', async () => {
      const setOpen = vi.fn();
      const { user } = renderInSheet(
        <VotableFeatureForm
          serviceInstanceId="instance-1"
          handleSubmit={vi.fn()}
        />,
        { setOpen }
      );

      await user.click(screen.getByRole('button', { name: /Utils.Cancel/i }));

      expect(setOpen).toHaveBeenCalledWith(false);
    });

    it('should not close the panel when cancelling while the save is in flight', async () => {
      const setOpen = vi.fn();
      const { user } = renderInSheet(
        <VotableFeatureForm
          serviceInstanceId="instance-1"
          handleSubmit={vi.fn()}
        />,
        { busy: true, setOpen }
      );

      await user.click(screen.getByRole('button', { name: /Utils.Cancel/i }));

      expect(setOpen).not.toHaveBeenCalled();
    });

    it('should call handleDelete after confirming the deletion', async () => {
      const handleDelete = vi.fn();
      const { user } = renderInSheet(
        <VotableFeatureForm
          feature={buildFeature()}
          serviceInstanceId="instance-1"
          handleDelete={handleDelete}
          handleSubmit={vi.fn()}
        />
      );

      await user.click(
        screen.getByRole('button', { name: /^MenuActions.Delete$/i })
      );
      await user.click(
        screen.getByRole('button', { name: /^MenuActions.Delete$/i })
      );

      expect(handleDelete).toHaveBeenCalledTimes(1);
    });
  });
});
