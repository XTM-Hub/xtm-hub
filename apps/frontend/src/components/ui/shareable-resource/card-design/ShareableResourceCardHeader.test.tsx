import { buildDocumentFixture } from '@/utils/test/document-overrides';
import testRender from '@/utils/test/test-render';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ShareableResourceCardHeader } from './ShareableResourceCardHeader';

const NAME = 'A connector name';
const USE_CASE = 'Threat detection';
const ENTITY_TYPE = 'Malware';

const renderHeader = () =>
  testRender(
    <ShareableResourceCardHeader
      document={buildDocumentFixture({
        name: NAME,
        use_cases: [{ id: 'uc-1', name: USE_CASE }],
        entity_types: [ENTITY_TYPE],
      })}
      serviceInstanceId="svc-id"
    />
  );

describe('ShareableResourceCardHeader', () => {
  it('should show the name as the card heading when rendering a resource', () => {
    // Given / When
    renderHeader();

    // Then
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(NAME);
  });

  it('should use the requested heading level when the card sits under a section title', () => {
    // Given / When
    testRender(
      <ShareableResourceCardHeader
        document={buildDocumentFixture({ name: NAME })}
        serviceInstanceId="svc-id"
        headingLevel="h3"
      />
    );

    // Then
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(NAME);
  });

  it('renders the use cases and no entity types', () => {
    renderHeader();

    expect(screen.getByText(USE_CASE)).toBeInTheDocument();
    expect(screen.queryByText(ENTITY_TYPE)).not.toBeInTheDocument();
  });
});

describe('ShareableResourceCardHeader overview', () => {
  const renderWithType = (showOverview?: boolean) =>
    testRender(
      <ShareableResourceCardHeader
        document={buildDocumentFixture({
          name: NAME,
          type: 'opencti_integration',
          use_cases: [],
        })}
        serviceInstanceId="svc-id"
        showOverview={showOverview}
      />
    );

  it('should hide the platform and library line when the card is in a library', () => {
    // Given / When
    renderWithType();

    // Then
    expect(
      screen.queryByText('OpenCTI - Menu.Integrations')
    ).not.toBeInTheDocument();
  });

  it('should show the platform and library line when the overview is requested', () => {
    // Given / When
    renderWithType(true);

    // Then
    expect(screen.getByText('OpenCTI - Menu.Integrations')).toBeInTheDocument();
  });
});
