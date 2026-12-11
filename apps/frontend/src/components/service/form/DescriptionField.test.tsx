import { ServiceFormDescriptionField } from '@/components/service/form/DescriptionField';
import { Form, FormField } from '@/components/ui/form';
import testRender from '@/utils/test/test-render';
import { screen } from '@testing-library/react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';

const LABEL = 'Service.Form.DescriptionLabel';
const PREVIEW_LABEL = 'DesignSystem.MarkdownField.Preview';
const WRITE_LABEL = 'DesignSystem.MarkdownField.Write';
const ERROR_MESSAGE = 'The description is invalid';

interface TestFormProps {
  defaultValue?: string;
  disabled?: boolean;
  required?: boolean;
  withError?: boolean;
  onSubmit?: (values: { description?: string }) => void;
}

const TestForm = ({
  defaultValue,
  disabled,
  required,
  withError,
  onSubmit = vi.fn(),
}: TestFormProps) => {
  const form = useForm<{ description?: string }>({
    defaultValues: { description: defaultValue },
  });

  useEffect(() => {
    if (withError) {
      form.setError('description', { message: ERROR_MESSAGE });
    }
  }, [form, withError]);

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <ServiceFormDescriptionField
              field={field}
              documentType="CSV Feed"
              disabled={disabled}
              required={required}
            />
          )}
        />
        <button type="submit">submit</button>
      </form>
    </Form>
  );
};

const getTextarea = () =>
  screen.getByRole('textbox', { name: new RegExp(LABEL) });

describe('ServiceFormDescriptionField', () => {
  it('should name the markdown editor after its form label', () => {
    testRender(<TestForm />);

    expect(
      screen.getByRole('textbox', { name: 'Service.Form.DescriptionLabel' })
    ).toHaveAttribute('placeholder', 'Service.Form.DescriptionPlaceholder');
  });

  it('should mark the field as required when the description is required', () => {
    // Given / When
    testRender(<TestForm required />);

    // Then
    expect(getTextarea()).toBeRequired();
    expect(screen.getByText('*')).toBeInTheDocument();
  });

  it('should not mark the field as required by default', () => {
    // Given / When
    testRender(<TestForm />);

    // Then
    expect(getTextarea()).not.toBeRequired();
  });

  it('should disable the textarea when the field is disabled', () => {
    // Given / When
    testRender(<TestForm disabled />);

    // Then
    expect(getTextarea()).toBeDisabled();
  });

  it('should submit the typed markdown', async () => {
    // Given
    const onSubmit = vi.fn();
    const { user } = testRender(<TestForm onSubmit={onSubmit} />);

    // When
    await user.type(getTextarea(), 'Some text');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    // Then
    expect(onSubmit).toHaveBeenCalledWith(
      { description: 'Some text' },
      expect.anything()
    );
  });

  it('should stop the submit natively when a required description is empty', async () => {
    // Given
    const onSubmit = vi.fn();
    const { user } = testRender(
      <TestForm
        required
        onSubmit={onSubmit}
      />
    );

    // When
    await user.click(screen.getByRole('button', { name: 'submit' }));

    // Then
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('should show the form error and flag the field as invalid', async () => {
    // Given / When
    testRender(<TestForm withError />);

    // Then
    expect(await screen.findByText(ERROR_MESSAGE)).toBeInTheDocument();
    expect(getTextarea()).toBeInvalid();
  });

  it('should preview the markdown with the Hub renderer and keep it when going back to write', async () => {
    // Given
    const { user } = testRender(<TestForm defaultValue={'# Title\n\n**x**'} />);

    // When
    await user.click(screen.getByRole('radio', { name: PREVIEW_LABEL }));

    // Then
    expect(
      screen.getByRole('heading', { level: 1, name: 'Title' })
    ).toBeInTheDocument();
    expect(screen.getByText('x').tagName).toBe('STRONG');

    // When
    await user.click(screen.getByRole('radio', { name: WRITE_LABEL }));

    // Then
    expect(getTextarea()).toHaveValue('# Title\n\n**x**');
  });

  it('should no longer render the react-md-editor editor', () => {
    // Given / When
    const { container } = testRender(<TestForm />);

    // Then
    expect(container.querySelector('.w-md-editor')).not.toBeInTheDocument();
  });
});
