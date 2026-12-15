import {
  buildClickParams,
  findTrackedElement,
} from '@/lib/analytics/analytics.click';
import { ANALYTICS_PANEL_CLOSE_LABEL_ATTRIBUTE } from '@/lib/analytics/analytics.consts';
import {
  analyticsProduct,
  analyticsResource,
} from '@/lib/analytics/analytics.context';
import {
  analyticsId,
  analyticsPanelClose,
} from '@/lib/analytics/analytics.ids';
import { ShareableResourceType } from '@/utils/shareable-resources/shareable-resources.types';
import testRender from '@/utils/test/test-render';
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
} from '@filigran/design-system';
import { PlatformIdentifier } from '@graphql/generated';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

const TITLE = 'Edit playbook';
const CLOSE_LABEL = 'Close the panel';
const NESTED_TITLE = 'Nested dialog';
const NESTED_BUTTON = 'Nested button';
const BODY_BUTTON = 'Body button';
const OTHER_LABEL = 'Other label';
const CANCEL_LABEL = 'Cancel';
const PAGE_TYPE = 'Library';
const RESOURCE_UUID = '3f2a1b4c-5d6e-4f70-8a9b-0c1d2e3f4a5b';
const RESOURCE_NAME = 'Ransomware playbook';
const OPENCTI = 'OpenCTI';

const renderDrawer = (panelCloseLabel: string | undefined = CLOSE_LABEL) =>
  testRender(
    <Drawer open>
      <DrawerContent
        aria-describedby={undefined}
        {...analyticsResource({
          id: RESOURCE_UUID,
          name: RESOURCE_NAME,
          type: ShareableResourceType.OPENCTI_PLAYBOOK,
        })}
        {...analyticsProduct(PlatformIdentifier.Opencti)}
        {...(panelCloseLabel && analyticsPanelClose(panelCloseLabel))}>
        <DrawerHeader
          title={TITLE}
          closeLabel={CLOSE_LABEL}
        />
        <DrawerBody>
          <DrawerClose asChild>
            <Button {...analyticsId('admin_form_cancel')}>
              {CANCEL_LABEL}
            </Button>
          </DrawerClose>
          <button type="button">Untracked</button>
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );

describe('findTrackedElement', () => {
  it('should read the panel close id from the header close control when the panel names it', () => {
    // Given
    renderDrawer();
    const control = screen.getByRole('button', { name: CLOSE_LABEL });

    // When
    const tracked = findTrackedElement(control);

    // Then
    expect(tracked).toEqual({
      element: control,
      elementId: 'common_panel_close',
    });
  });

  it('should send the context of the panel with the close click', () => {
    // Given
    renderDrawer();
    const tracked = findTrackedElement(
      screen.getByRole('button', { name: CLOSE_LABEL })
    )!;

    // When
    const params = buildClickParams(tracked, PAGE_TYPE);

    // Then
    expect(params).toEqual(
      expect.objectContaining({
        element_id: 'common_panel_close',
        action: 'Close side panel',
        resource_id: RESOURCE_UUID,
        resource_name: RESOURCE_NAME,
        product: OPENCTI,
      })
    );
  });

  it('should keep the id of another control of the panel', () => {
    // Given
    renderDrawer();

    // When
    const tracked = findTrackedElement(
      screen.getByRole('button', { name: CANCEL_LABEL })
    );

    // Then
    expect(tracked?.elementId).toBe('admin_form_cancel');
  });

  it('should track nothing for a control of the panel without an id or the close name', () => {
    // Given
    renderDrawer();

    // When
    const tracked = findTrackedElement(
      screen.getByRole('button', { name: 'Untracked' })
    );

    // Then
    expect(tracked).toBeNull();
  });

  it('should track nothing for a same-named button of a dialog opened inside the panel', () => {
    // Given
    testRender(
      <Drawer open>
        <DrawerContent
          aria-describedby={undefined}
          {...analyticsPanelClose(CLOSE_LABEL)}>
          <DrawerHeader
            title={TITLE}
            closeLabel={CLOSE_LABEL}
          />
          <DrawerBody>
            <Dialog open>
              <DialogContent aria-describedby={undefined}>
                <DialogTitle>{NESTED_TITLE}</DialogTitle>
                <button
                  type="button"
                  aria-label={CLOSE_LABEL}>
                  {NESTED_BUTTON}
                </button>
              </DialogContent>
            </Dialog>
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    );
    const nested = screen.getByText(NESTED_BUTTON).closest('button')!;

    // When
    const tracked = findTrackedElement(nested);

    // Then
    expect(tracked).toBeNull();
  });

  it('should track nothing for a same-named button of the panel body', () => {
    // Given
    testRender(
      <Drawer open>
        <DrawerContent
          aria-describedby={undefined}
          {...analyticsPanelClose(CLOSE_LABEL)}>
          <DrawerHeader
            title={TITLE}
            closeLabel={CLOSE_LABEL}
          />
          <DrawerBody>
            <button
              type="button"
              aria-label={CLOSE_LABEL}>
              {BODY_BUTTON}
            </button>
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    );
    const bodyButton = screen.getByText(BODY_BUTTON).closest('button')!;

    // When
    const tracked = findTrackedElement(bodyButton);

    // Then
    expect(tracked).toBeNull();
  });

  it('should track nothing for the close control when the panel does not name it', () => {
    // Given
    renderDrawer('');

    // When
    const tracked = findTrackedElement(
      screen.getByRole('button', { name: CLOSE_LABEL })
    );

    // Then
    expect(tracked).toBeNull();
  });

  it('should track nothing when the panel names another label than the control', () => {
    // Given
    renderDrawer(OTHER_LABEL);

    // When
    const tracked = findTrackedElement(
      screen.getByRole('button', { name: CLOSE_LABEL })
    );

    // Then
    expect(tracked).toBeNull();
  });

  it('should expose the label of the panel close control as a data attribute', () => {
    // When / Then
    expect(analyticsPanelClose(CLOSE_LABEL)).toEqual({
      [ANALYTICS_PANEL_CLOSE_LABEL_ATTRIBUTE]: CLOSE_LABEL,
    });
  });
});
