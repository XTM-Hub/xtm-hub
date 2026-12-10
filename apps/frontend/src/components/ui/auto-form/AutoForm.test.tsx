import testRender from '@/utils/test/test-render';
import { DrawerBody } from '@filigran/design-system';
import { screen, waitFor, within } from '@testing-library/react';
import { createRef, useEffect } from 'react';
import { useFormContext } from 'react-hook-form';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AutoForm } from './AutoForm';
import type { AutoFormInputComponentProps } from './types';

const NAME_LABEL = 'Name';
const BEAUTIFIED_LABEL = 'First Name';
const PUBLISHED_LABEL = 'Published';
const COUNT_LABEL = 'Count';
const LICENSE_LABEL = 'License';
const NOTIFY_LABEL = 'Notify';
const ADDRESS_KEY = 'address';
const CITY_LABEL = 'City';
const SUBMIT_LABEL = 'Submit';
const SAVE_LABEL = 'Save';
const NAME_VALUE = 'Filigran';
const PADDED_NAME_VALUE = `  ${NAME_VALUE}  `;
const TYPED_TEXT = 'XTM';
const LICENSES = ['Free', 'Commercial'] as const;
const TAGS_KEY = 'tags';
const TAGS = ['threat', 'intel'];
const REQUIRED_STAR = '*';
const FORM_CLASS = 'mt-4';
const FORM_ID = 'auto-form';

// Lists the keys the form holds, to check that every field of the schema has one
const FormKeys = () => {
  const { getValues } = useFormContext();
  return <output>{Object.keys(getValues()).sort().join(',')}</output>;
};

const stringsSchema = z.object({
  name: z.string(),
  firstName: z.string().optional(),
});

describe('AutoForm', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should draw a textbox per string named by its label, or by the beautified key without one', () => {
    // Given / When
    testRender(
      <AutoForm
        formSchema={stringsSchema}
        fieldConfig={{ name: { label: NAME_LABEL } }}
      />
    );

    // Then
    expect(
      screen.getByRole('textbox', { name: NAME_LABEL })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('textbox', { name: BEAUTIFIED_LABEL })
    ).toBeInTheDocument();
  });

  it('should mark only the required string as required', () => {
    // Given / When
    testRender(
      <AutoForm
        formSchema={stringsSchema}
        fieldConfig={{ name: { label: NAME_LABEL } }}
      />
    );

    // Then
    expect(screen.getByRole('textbox', { name: NAME_LABEL })).toHaveAttribute(
      'aria-required',
      'true'
    );
    expect(
      screen.getByRole('textbox', { name: BEAUTIFIED_LABEL })
    ).not.toHaveAttribute('aria-required', 'true');
  });

  it('should draw a boolean as a checkbox and a number as a spinbutton', () => {
    // Given
    const formSchema = z.object({
      published: z.boolean().optional(),
      count: z.number().optional(),
    });

    // When
    testRender(
      <AutoForm
        formSchema={formSchema}
        fieldConfig={{
          published: { label: PUBLISHED_LABEL },
          count: { label: COUNT_LABEL },
        }}
      />
    );

    // Then
    expect(
      screen.getByRole('checkbox', { name: PUBLISHED_LABEL })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('spinbutton', { name: COUNT_LABEL })
    ).toBeInTheDocument();
  });

  it('should prefill the fields from values', () => {
    // Given / When
    testRender(
      <AutoForm
        formSchema={stringsSchema}
        values={{ name: NAME_VALUE }}
        fieldConfig={{ name: { label: NAME_LABEL } }}
      />
    );

    // Then
    expect(screen.getByRole('textbox', { name: NAME_LABEL })).toHaveValue(
      NAME_VALUE
    );
  });

  it('should keep a key for every field of the schema when values leave some out', async () => {
    // Given / When
    testRender(
      <AutoForm
        formSchema={stringsSchema}
        values={{ name: NAME_VALUE }}>
        <FormKeys />
      </AutoForm>
    );

    // Then
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('firstName,name')
    );
  });

  it('should submit the values parsed by the schema', async () => {
    // Given
    const formSchema = z.object({ name: z.string().trim() });
    const onSubmit = vi.fn();
    const { user } = testRender(
      <AutoForm
        formSchema={formSchema}
        values={{ name: PADDED_NAME_VALUE }}
        fieldConfig={{ name: { label: NAME_LABEL } }}
        onSubmit={onSubmit}>
        <button type="submit">{SUBMIT_LABEL}</button>
      </AutoForm>
    );

    // When
    await user.click(screen.getByRole('button', { name: SUBMIT_LABEL }));

    // Then
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        { name: NAME_VALUE },
        expect.anything()
      )
    );
  });

  it('should call onValuesChange with the values when the user types', async () => {
    // Given
    const onValuesChange = vi.fn();
    const { user } = testRender(
      <AutoForm
        formSchema={stringsSchema}
        fieldConfig={{ name: { label: NAME_LABEL } }}
        onValuesChange={onValuesChange}
      />
    );

    // When
    await user.type(
      screen.getByRole('textbox', { name: NAME_LABEL }),
      TYPED_TEXT
    );

    // Then
    expect(onValuesChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: TYPED_TEXT }),
      expect.anything()
    );
  });

  it('should pass the formState to children given as a function', async () => {
    // Given
    const { user } = testRender(
      <AutoForm
        formSchema={stringsSchema}
        fieldConfig={{ name: { label: NAME_LABEL } }}>
        {({ isDirty }) => (
          <button
            type="submit"
            disabled={!isDirty}>
            {SAVE_LABEL}
          </button>
        )}
      </AutoForm>
    );
    expect(screen.getByRole('button', { name: SAVE_LABEL })).toBeDisabled();

    // When
    await user.type(
      screen.getByRole('textbox', { name: NAME_LABEL }),
      TYPED_TEXT
    );

    // Then
    expect(screen.getByRole('button', { name: SAVE_LABEL })).toBeEnabled();
  });

  it('should draw one radio per enum value and a hidden star when fieldType is radio', () => {
    // Given
    const formSchema = z.object({ license: z.enum(LICENSES) });

    // When
    testRender(
      <AutoForm
        formSchema={formSchema}
        fieldConfig={{ license: { label: LICENSE_LABEL, fieldType: 'radio' } }}
      />
    );

    // Then
    const group = screen.getByRole('radiogroup', { name: LICENSE_LABEL });
    expect(within(group).getAllByRole('radio')).toHaveLength(LICENSES.length);
    const label = screen.getByText(LICENSE_LABEL, { selector: 'label' });
    expect(within(label).getByText(REQUIRED_STAR)).toHaveAttribute(
      'aria-hidden',
      'true'
    );
  });

  it('should draw a switch named by its label when fieldType is switch', () => {
    // Given
    const formSchema = z.object({ notify: z.boolean().optional() });

    // When
    testRender(
      <AutoForm
        formSchema={formSchema}
        fieldConfig={{ notify: { label: NOTIFY_LABEL, fieldType: 'switch' } }}
      />
    );

    // Then
    expect(
      screen.getByRole('switch', { name: NOTIFY_LABEL })
    ).toBeInTheDocument();
  });

  it('should pass the field to a component fieldType on an array field', async () => {
    // Given
    const formSchema = z.object({ [TAGS_KEY]: z.array(z.string()) });
    const TagsField = ({ field, fieldProps }: AutoFormInputComponentProps) => (
      <p>{`${field.name}: ${(fieldProps.value as string[]).join(', ')}`}</p>
    );

    // When
    testRender(
      <AutoForm
        formSchema={formSchema}
        values={{ [TAGS_KEY]: TAGS }}
        fieldConfig={{ [TAGS_KEY]: { fieldType: TagsField } }}
      />
    );

    // Then
    expect(
      await screen.findByText(`${TAGS_KEY}: ${TAGS.join(', ')}`)
    ).toBeInTheDocument();
  });

  it('should render a nested object only through a component fieldType', async () => {
    // Given
    const formSchema = z.object({
      address: z.object({ city: z.string().optional() }),
    });
    const AddressField = ({ field }: AutoFormInputComponentProps) => (
      <p>{`${field.name}: custom`}</p>
    );

    // When
    testRender(
      <AutoForm
        formSchema={formSchema}
        fieldConfig={{ address: { fieldType: AddressField } }}
      />
    );

    // Then
    expect(await screen.findByText(`${ADDRESS_KEY}: custom`)).toBeVisible();
    expect(
      screen.queryByRole('textbox', { name: CITY_LABEL })
    ).not.toBeInTheDocument();
  });

  it('should not default an object field to an array', async () => {
    // Given
    const formSchema = z.object({
      address: z.object({ city: z.string().optional() }),
    });
    const AddressField = ({ fieldProps }: AutoFormInputComponentProps) => (
      <p>{`isArray: ${Array.isArray(fieldProps.value)}`}</p>
    );

    // When
    testRender(
      <AutoForm
        formSchema={formSchema}
        fieldConfig={{ address: { fieldType: AddressField } }}
      />
    );

    // Then
    expect(await screen.findByText('isArray: false')).toBeVisible();
  });

  it('should throw for a nested object without a component fieldType', () => {
    // Given
    const formSchema = z.object({
      address: z.object({ city: z.string().optional() }),
    });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    // When / Then
    expect(() => testRender(<AutoForm formSchema={formSchema} />)).toThrow(
      /object field "address" has no built-in renderer/
    );
  });

  it('should add the className to the form', () => {
    // Given / When
    testRender(
      <AutoForm
        formSchema={stringsSchema}
        fieldConfig={{ name: { label: NAME_LABEL } }}
        className={FORM_CLASS}
      />
    );

    // Then
    expect(
      screen.getByRole('textbox', { name: NAME_LABEL }).closest('form')
    ).toHaveClass(FORM_CLASS);
  });

  it('should render the form as the root element', () => {
    // Given / When
    const { container } = testRender(
      <AutoForm
        formSchema={stringsSchema}
        fieldConfig={{ name: { label: NAME_LABEL } }}
      />
    );

    // Then
    expect(container.firstElementChild?.tagName).toBe('FORM');
  });

  it('should forward the ref and the form attributes to the form', () => {
    // Given
    const ref = createRef<HTMLFormElement>();

    // When
    testRender(
      <AutoForm
        ref={ref}
        id={FORM_ID}
        formSchema={stringsSchema}
        fieldConfig={{ name: { label: NAME_LABEL } }}
      />
    );

    // Then
    expect(ref.current).toBe(
      screen.getByRole('textbox', { name: NAME_LABEL }).closest('form')
    );
    expect(ref.current).toHaveAttribute('id', FORM_ID);
  });

  it('should be the element a DrawerBody renders as when it is its child', () => {
    // Given / When
    testRender(
      <DrawerBody asChild>
        <AutoForm
          formSchema={stringsSchema}
          fieldConfig={{ name: { label: NAME_LABEL } }}
        />
      </DrawerBody>
    );

    // Then
    expect(
      screen.getByRole('textbox', { name: NAME_LABEL }).closest('form')
    ).toHaveClass('overflow-y-auto');
  });

  it('should not report the form dirty when a field of a form without values is set to the value it holds', async () => {
    // Given
    const TAGS_FIELD = ({ field }: AutoFormInputComponentProps) => {
      useEffect(() => {
        field.onChange([]);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as a field normalizing its value on mount
      }, []);
      return null;
    };
    const formSchema = z.object({
      name: z.string(),
      [TAGS_KEY]: z.array(z.string()).default([]),
    });

    // When
    testRender(
      <AutoForm
        formSchema={formSchema}
        fieldConfig={{
          name: { label: NAME_LABEL },
          [TAGS_KEY]: { fieldType: TAGS_FIELD },
        }}>
        {({ isDirty }) => <output>{`dirty: ${isDirty}`}</output>}
      </AutoForm>
    );

    // Then
    await waitFor(() =>
      expect(screen.getByText('dirty: false')).toBeInTheDocument()
    );
  });
});
