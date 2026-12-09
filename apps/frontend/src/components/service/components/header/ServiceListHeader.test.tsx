import {
  ServiceListDisplayMode,
  ServiceListHeader,
} from '@/components/service/components/header/ServiceListHeader';
import { AppServiceListStorageKeyContext } from '@/components/service/components/ServiceListStorageKeyContext';
import { ServiceListStorageKey } from '@/utils/filters-storage.utils';
import { ShareableResourceType } from '@/utils/shareable-resources/shareable-resources.types';
import { readTrackedEvents, startAnalytics } from '@/utils/test/analytics';
import testRender from '@/utils/test/test-render';
import { DocumentOrdering, OrderingMode } from '@graphql/generated';
import { screen } from '@testing-library/react';
import { ComponentProps, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

const FILTERS_BUTTON_LABEL = 'Service.List.Filters';

const testState = vi.hoisted(() => ({
  useServiceListStorage: vi.fn(),
  setOrderBy: vi.fn(),
  setOrderMode: vi.fn(),
  setDisplayMode: vi.fn(),
  cancelDebouncedSearch: vi.fn(),
}));

vi.mock('usehooks-ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('usehooks-ts')>()),
  useDebounceCallback: (callback: (value: string) => void) =>
    Object.assign((value: string) => callback(value), {
      cancel: testState.cancelDebouncedSearch,
    }),
}));

vi.mock('@/hooks/use-service-list-storage', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/hooks/use-service-list-storage')
  >()),
  useServiceListStorage: testState.useServiceListStorage,
}));

const buildStorageState = (displayMode = ServiceListDisplayMode.List) => ({
  orderBy: DocumentOrdering.Name,
  orderMode: OrderingMode.Asc,
  setOrderBy: testState.setOrderBy,
  setOrderMode: testState.setOrderMode,
  displayMode,
  setDisplayMode: testState.setDisplayMode,
});

const renderHeader = (
  props?: Partial<ComponentProps<typeof ServiceListHeader>>
) =>
  testRender(
    <AppServiceListStorageKeyContext
      storageKey={ServiceListStorageKey.OpenCTIIntegrationFeeds}>
      <ServiceListHeader
        search=""
        onSearchChange={vi.fn()}
        resourceType={ShareableResourceType.OPENCTI_INTEGRATION}
        {...props}
      />
    </AppServiceListStorageKeyContext>
  );

describe('ServiceListHeader', () => {
  it('renders search, actions and pagination controls', () => {
    testState.useServiceListStorage.mockReturnValue(buildStorageState());

    renderHeader({
      actions: <button type="button">extra-action</button>,
      paginationControls: <div>pagination-controls</div>,
    });

    expect(
      screen.getByPlaceholderText('GenericActions.Search')
    ).toBeInTheDocument();
    expect(screen.getByText('pagination-controls')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'extra-action' })
    ).toBeInTheDocument();
  });

  it('calls onSearchChange when typing in search input', async () => {
    testState.useServiceListStorage.mockReturnValue(buildStorageState());
    const onSearchChange = vi.fn();
    const { user } = renderHeader({ onSearchChange });

    await user.type(
      screen.getByPlaceholderText('GenericActions.Search'),
      'opencti'
    );

    expect(onSearchChange).toHaveBeenLastCalledWith('opencti');
  });

  it('should call onSearchChange with an empty value when clearing the search', async () => {
    // Given
    testState.useServiceListStorage.mockReturnValue(buildStorageState());
    const onSearchChange = vi.fn();
    const { user } = renderHeader({ onSearchChange });
    await user.type(
      screen.getByPlaceholderText('GenericActions.Search'),
      'opencti'
    );
    testState.cancelDebouncedSearch.mockClear();

    // When
    await user.click(
      screen.getByRole('button', { name: 'DesignSystem.SearchField.Clear' })
    );

    // Then
    expect(testState.cancelDebouncedSearch).toHaveBeenCalledOnce();
    expect(onSearchChange).toHaveBeenLastCalledWith('');
  });

  it.each`
    initialDisplayMode             | clickedLabel               | expectedMode
    ${ServiceListDisplayMode.List} | ${'Service.List.ViewTab'}  | ${ServiceListDisplayMode.Tab}
    ${ServiceListDisplayMode.Tab}  | ${'Service.List.ViewList'} | ${ServiceListDisplayMode.List}
  `(
    'changes display mode from $initialDisplayMode when clicking $clickedLabel',
    async ({ initialDisplayMode, clickedLabel, expectedMode }) => {
      testState.useServiceListStorage.mockReturnValue(
        buildStorageState(initialDisplayMode)
      );
      const onDisplayModeChange = vi.fn();
      const { user } = renderHeader({ onDisplayModeChange });

      await user.click(screen.getByRole('radio', { name: clickedLabel }));

      expect(testState.setDisplayMode).toHaveBeenCalledWith(expectedMode);
      expect(onDisplayModeChange).toHaveBeenCalledWith(expectedMode);
    }
  );

  it.each`
    initialDisplayMode             | expectedTabChecked | expectedListChecked
    ${ServiceListDisplayMode.Tab}  | ${'true'}          | ${'false'}
    ${ServiceListDisplayMode.List} | ${'false'}         | ${'true'}
  `(
    'marks the selected display mode as checked for mode=$initialDisplayMode',
    ({ initialDisplayMode, expectedTabChecked, expectedListChecked }) => {
      testState.useServiceListStorage.mockReturnValue(
        buildStorageState(initialDisplayMode)
      );

      renderHeader();

      expect(
        screen.getByRole('radio', { name: 'Service.List.ViewTab' })
      ).toHaveAttribute('aria-checked', expectedTabChecked);
      expect(
        screen.getByRole('radio', { name: 'Service.List.ViewList' })
      ).toHaveAttribute('aria-checked', expectedListChecked);
    }
  );

  it('should give both display mode icons the same size', () => {
    // Given
    testState.useServiceListStorage.mockReturnValue(buildStorageState());

    // When
    renderHeader();

    // Then
    ['Service.List.ViewTab', 'Service.List.ViewList'].forEach((name) => {
      const icon = screen.getByRole('radio', { name }).querySelector('svg');
      expect(icon).toHaveClass('h-4', 'w-4');
    });
  });

  it('should not change the display mode when clicking the selected one', async () => {
    // Given
    testState.setDisplayMode.mockClear();
    testState.useServiceListStorage.mockReturnValue(
      buildStorageState(ServiceListDisplayMode.List)
    );
    const onDisplayModeChange = vi.fn();
    const { user } = renderHeader({ onDisplayModeChange });

    // When
    await user.click(
      screen.getByRole('radio', { name: 'Service.List.ViewList' })
    );

    // Then
    expect(testState.setDisplayMode).not.toHaveBeenCalled();
    expect(onDisplayModeChange).not.toHaveBeenCalled();
  });

  it('should switch the display mode with the arrow keys', async () => {
    // Given
    // The stored mode follows the setter, as the real storage does, so the group sees the new selection.
    testState.setDisplayMode.mockReset();
    testState.useServiceListStorage.mockImplementation(() => {
      const [displayMode, setDisplayMode] = useState(
        ServiceListDisplayMode.List
      );
      return {
        ...buildStorageState(displayMode),
        setDisplayMode: (mode: ServiceListDisplayMode) => {
          testState.setDisplayMode(mode);
          setDisplayMode(mode);
        },
      };
    });
    const { user } = renderHeader();
    screen.getByRole('radio', { name: 'Service.List.ViewList' }).focus();

    // When
    await user.keyboard('{ArrowLeft}');

    // Then
    expect(testState.setDisplayMode).toHaveBeenLastCalledWith(
      ServiceListDisplayMode.Tab
    );
    expect(
      screen.getByRole('radio', { name: 'Service.List.ViewTab' })
    ).toHaveFocus();

    // When
    await user.keyboard('{ArrowRight}');

    // Then
    expect(testState.setDisplayMode).toHaveBeenLastCalledWith(
      ServiceListDisplayMode.List
    );
    expect(
      screen.getByRole('radio', { name: 'Service.List.ViewList' })
    ).toHaveFocus();
  });

  it('should name the display mode group', () => {
    // Given
    testState.useServiceListStorage.mockReturnValue(buildStorageState());

    // When
    renderHeader();

    // Then
    expect(
      screen.getByRole('radiogroup', { name: 'Service.List.DisplayMode' })
    ).toBeInTheDocument();
  });

  it('should name the display mode options and hide their icons from assistive technology', () => {
    // Given
    testState.useServiceListStorage.mockReturnValue(buildStorageState());

    // When
    renderHeader();

    // Then
    ['Service.List.ViewTab', 'Service.List.ViewList'].forEach((name) => {
      const icon = screen.getByRole('radio', { name }).querySelector('svg');
      expect(icon).toHaveAttribute('aria-hidden', 'true');
    });
  });

  it('toggles ordering mode when clicking sort direction button', async () => {
    testState.useServiceListStorage.mockReturnValue(buildStorageState());
    const { user } = renderHeader();

    await user.click(
      screen.getByRole('button', { name: 'SortControls.SortBy asc' })
    );

    expect(testState.setOrderMode).toHaveBeenCalledWith(OrderingMode.Desc);
  });

  it('should store the sort field when the user picks another one', async () => {
    // Given
    testState.useServiceListStorage.mockReturnValue(buildStorageState());
    const { user } = renderHeader();

    // When
    await user.click(
      screen.getByRole('combobox', { name: 'SortControls.SortBy' })
    );
    await user.click(
      screen.getByRole('option', {
        name: `DocumentOrdering.${DocumentOrdering.CreatedAt}`,
      })
    );

    // Then
    expect(testState.setOrderBy).toHaveBeenCalledWith(
      DocumentOrdering.CreatedAt
    );
  });

  it('should not render the filters button when no filters are given', () => {
    // Given
    testState.useServiceListStorage.mockReturnValue(buildStorageState());

    // When
    renderHeader();

    // Then
    expect(
      screen.queryByRole('button', { name: FILTERS_BUTTON_LABEL })
    ).not.toBeInTheDocument();
  });

  it.each([
    [OrderingMode.Asc, 'Descending'],
    [OrderingMode.Desc, 'Ascending'],
  ])(
    'should send the new sort of the list when the %s order is toggled',
    async (orderMode, expectedOrderMode) => {
      // Given
      startAnalytics();
      testState.useServiceListStorage.mockReturnValue({
        ...buildStorageState(),
        orderMode,
      });
      const { user } = renderHeader();

      // When
      await user.click(
        screen.getByRole('button', { name: `SortControls.SortBy ${orderMode}` })
      );

      // Then
      expect(readTrackedEvents('sort_change')).toEqual([
        {
          order_by: 'Name',
          order_mode: expectedOrderMode,
          library: 'Integrations',
          product: 'OpenCTI',
        },
      ]);
    }
  );

  it('should send the picked order when the user picks another one', async () => {
    // Given
    startAnalytics();
    testState.useServiceListStorage.mockReturnValue(buildStorageState());
    const { user } = renderHeader();

    // When
    await user.click(
      screen.getByRole('combobox', { name: 'SortControls.SortBy' })
    );
    await user.click(
      screen.getByRole('option', {
        name: `DocumentOrdering.${DocumentOrdering.UpdatedAt}`,
      })
    );

    // Then
    expect(readTrackedEvents('sort_change')).toEqual([
      expect.objectContaining({
        order_by: 'Update date',
        order_mode: 'Ascending',
      }),
    ]);
  });
});
