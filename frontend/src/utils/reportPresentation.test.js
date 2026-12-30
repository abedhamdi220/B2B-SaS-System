import {
  getReportSheetNames,
  parseReportSummary,
} from './reportPresentation';

describe('report presentation helpers', () => {
  test('parses a serialized report summary safely', () => {
    expect(parseReportSummary('{"Sales":{"meta":{"total_rows":12}}}')).toEqual({
      Sales: { meta: { total_rows: 12 } },
    });
  });

  test('keeps only actual sheet names and excludes deterministic insights', () => {
    expect(getReportSheetNames({
      Sales: {},
      Customers: {},
      deterministic_insights: { Sales: [] },
    })).toEqual(['Sales', 'Customers']);
  });

  test('returns an empty summary for malformed or unsupported payloads', () => {
    expect(parseReportSummary('{invalid json')).toEqual({});
    expect(parseReportSummary(null)).toEqual({});
    expect(parseReportSummary([])).toEqual({});
  });

  test('handles an empty report without inventing a sheet', () => {
    expect(getReportSheetNames({ deterministic_insights: {} })).toEqual([]);
  });
});
