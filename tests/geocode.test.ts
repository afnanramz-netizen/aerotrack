import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseReverseGeocodeResponse } from '../src/lib/geocode/parse';

describe('reverse geocoding', () => {
  it('builds a city, region, country label on land', () => {
    const place = parseReverseGeocodeResponse({
      city: 'Atlanta',
      locality: 'College Park',
      principalSubdivision: 'Georgia',
      countryName: 'United States of America',
    });
    assert.deepEqual(place, {
      label: 'Atlanta, Georgia, United States of America',
      city: 'Atlanta',
      subdivision: 'Georgia',
      country: 'United States of America',
    });
  });

  it('falls back to locality for an ocean position with no admin area', () => {
    const place = parseReverseGeocodeResponse({
      city: '',
      locality: 'Atlantic Ocean',
      principalSubdivision: '',
      countryName: '',
    });
    assert.deepEqual(place, {
      label: 'Atlantic Ocean',
      city: null,
      subdivision: null,
      country: null,
    });
  });

  it('drops a subdivision that duplicates the place name', () => {
    const place = parseReverseGeocodeResponse({
      city: 'Singapore',
      principalSubdivision: 'Singapore',
      countryName: 'Singapore',
    });
    assert.equal(place?.label, 'Singapore');
  });

  it('resolves to nothing when every field is blank', () => {
    assert.equal(parseReverseGeocodeResponse({ city: '', locality: '', countryName: '' }), null);
  });

  it('tolerates a malformed body', () => {
    assert.equal(parseReverseGeocodeResponse(null), null);
    assert.equal(parseReverseGeocodeResponse('junk'), null);
  });
});
