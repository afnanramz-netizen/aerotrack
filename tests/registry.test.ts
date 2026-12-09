import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseAircraftIdentityResponse } from '../src/lib/registry/parse';

describe('aircraft registry', () => {
  it('parses a known aircraft', () => {
    const identity = parseAircraftIdentityResponse('a3d3f0', {
      response: {
        aircraft: {
          type: 'A321 211SL',
          icao_type: 'A321',
          manufacturer: 'Airbus',
          mode_s: 'A3D3F0',
          registration: 'N346DN',
          registered_owner_country_iso_name: 'US',
          registered_owner_country_name: 'United States',
          registered_owner_operator_flag_code: 'DAL',
          registered_owner: 'Delta Air Lines',
          url_photo: 'https://example.com/full.jpg',
          url_photo_thumbnail: 'https://example.com/thumb.jpg',
        },
      },
    });
    assert.deepEqual(identity, {
      icao24: 'a3d3f0',
      registration: 'N346DN',
      manufacturer: 'Airbus',
      model: 'A321 211SL',
      typeCode: 'A321',
      operator: 'Delta Air Lines',
      operatorCountry: 'United States',
      photoUrl: 'https://example.com/thumb.jpg',
    });
  });

  it('falls back to the full photo when there is no thumbnail', () => {
    const identity = parseAircraftIdentityResponse('a3d3f0', {
      response: { aircraft: { registration: 'N1', url_photo: 'https://example.com/full.jpg' } },
    });
    assert.equal(identity?.photoUrl, 'https://example.com/full.jpg');
  });

  it('treats blank strings as missing', () => {
    const identity = parseAircraftIdentityResponse('a3d3f0', {
      response: { aircraft: { registration: '  ', manufacturer: 'Airbus' } },
    });
    assert.equal(identity?.registration, null);
    assert.equal(identity?.manufacturer, 'Airbus');
  });

  it('reads an unknown-aircraft answer as no record', () => {
    assert.equal(parseAircraftIdentityResponse('a3d3f0', { response: 'unknown aircraft' }), null);
  });

  it('tolerates a malformed body', () => {
    assert.equal(parseAircraftIdentityResponse('a3d3f0', null), null);
    assert.equal(parseAircraftIdentityResponse('a3d3f0', {}), null);
    assert.equal(parseAircraftIdentityResponse('a3d3f0', 'junk'), null);
    assert.equal(parseAircraftIdentityResponse('a3d3f0', { response: {} }), null);
  });
});
