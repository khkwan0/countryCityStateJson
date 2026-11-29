import {
  getAll,
  getCitiesByName,
  getCountries,
  getCountryByShort,
  getCountriesShort,
  getCountryInfoByShort,
  getStatesByShort,
  getCities,
} from '../index'
import * as server from '../server'
import {
  getAll as getAllLight,
  getCountriesShort as getCountriesShortLight,
  getStatesByShort as getStatesByShortLight,
  getCountryByShort as getCountryByShortLight,
} from '../countries'
import * as client from '../client'

describe('Server / default entry (sync full dataset)', () => {
  describe('getAll', () => {
    it('should return all country data', () => {
      const countries = getAll()
      expect(countries).toBeDefined()
      expect(Object.keys(countries).length).toBeGreaterThan(200)
      expect(server.getAll()).toBe(countries)
    })
  })

  describe('getCountriesShort', () => {
    it('should return all country short names', () => {
      const countries = getCountriesShort()
      expect(countries).toBeDefined()
      expect(countries.length).toBeGreaterThan(200)
      expect(countries).toContain('US')
    })
  })

  describe('getCountryByShort', () => {
    it('should return country data for valid country code', () => {
      const country = getCountryByShort('US')
      expect(country).toBeDefined()
      expect(country?.name).toBe('United States')
      expect(country?.states?.California).toBeDefined()
    })

    it('should return null for invalid country code', () => {
      const country = getCountryByShort('XX')
      expect(country).toBeNull()
    })
  })

  describe('getCountryInfoByShort', () => {
    it('should return country info for valid country code', () => {
      const country = getCountryInfoByShort('US')
      expect(country).toBeDefined()
      expect(country?.name).toBe('United States')
      expect(country?.shortName).toBe('US')
      expect((country as { states?: unknown }).states).toBeUndefined()
    })

    it('should return null for invalid country code', () => {
      const country = getCountryInfoByShort('XX')
      expect(country).toBeNull()
    })

    it('should use current ISO 4217 currency codes', () => {
      const expected: Record<string, string> = {
        LT: 'EUR',
        HR: 'EUR',
        BG: 'EUR',
        ZM: 'ZMW',
        BY: 'BYN',
        MR: 'MRU',
        ST: 'STN',
        VE: 'VES',
        SL: 'SLE',
        ZW: 'ZWG',
        CW: 'XCG',
        SX: 'XCG',
        CU: 'CUP',
        EH: 'MAD,DZD,MRU',
        US: 'USD,USN',
      }
      for (const [code, currency] of Object.entries(expected)) {
        expect(getCountryInfoByShort(code)?.currency).toBe(currency)
      }
    })
  })

  describe('getStatesByShort', () => {
    it('should return state data for valid country code', () => {
      const states = getStatesByShort('US')
      expect(states).toBeDefined()
      expect(states).toContain('California')
      expect(states).not.toContain('Midland')
      expect(states).not.toContain('Seward')
      expect(states).not.toContain('Lowa')
    })

    it('should return null for invalid country code', () => {
      const states = getStatesByShort('XX')
      expect(states).toBeNull()
    })
  })

  describe('getCities', () => {
    it('should return city data for valid city code', () => {
      const cities = getCities('US', 'California')
      expect(cities).toBeDefined()
      expect(cities).toContain('Los Angeles')
    })

    it('should return empty array for invalid state code', () => {
      const cities = getCities('US', 'XX')
      expect(cities).toEqual([])
    })

    it('should return null for invalid country code', () => {
      const cities = getCities('XX', 'California')
      expect(cities).toBeNull()
    })
  })

  describe('getCountries', () => {
    it('should return all country data', () => {
      const countries = getCountries()
      expect(countries).toBeDefined()
      expect(countries.length).toBeGreaterThan(200)
      expect(countries.some((c) => c.shortName === 'US' && c.name === 'United States')).toBe(true)
    })
  })

  describe('getCitiesByName', () => {
    it('should return city data for valid city name', () => {
      const cities = getCitiesByName('Los Angeles')
      expect(cities).toBeDefined()
      expect(cities.length).toBeGreaterThan(0)
      expect(cities[0].city.name).toMatch(/Los Angeles/i)
    })

    it('should return empty array for invalid city name', () => {
      // 'XX' stopped being invalid: "XX de Setiembre" is a real town in
      // Entre Ríos, Argentina. Use a string that prefixes no city name.
      const cities = getCitiesByName('Zzqxv')
      expect(cities).toEqual([])
    })
  })
})

describe('Lightweight countries entry', () => {
  it('exposes countries without embedding city arrays', () => {
    const countries = getCountriesShortLight()
    expect(countries.length).toBeGreaterThan(200)

    const us = getCountryByShortLight('US')
    expect(us?.name).toBe('United States')
    expect(us?.states?.California?.name).toBe('California')
    expect(Array.isArray(us?.states?.California)).toBe(false)

    const states = getStatesByShortLight('US')
    expect(states).toContain('California')

    const all = getAllLight()
    expect(Object.keys(all).length).toBe(countries.length)
  })
})

describe('Client entry (lazy per-country cities)', () => {
  afterEach(() => {
    client.clearClientCache()
  })

  it('serves sync metadata without loading city chunks', () => {
    expect(client.getCountriesShort()).toContain('US')
    expect(client.getStatesByShort('US')).toContain('California')
    expect(client.getCountryMetaByShort('US')?.states?.California?.name).toBe('California')
  })

  it('lazy-loads cities for a single country', async () => {
    const cities = await client.getCities('US', 'California')
    expect(cities).toContain('Los Angeles')

    const country = await client.getCountryByShort('US')
    expect(country?.name).toBe('United States')
    expect(Array.isArray(country?.states?.California)).toBe(true)
  })

  it('searches city names within one country', async () => {
    const hits = await client.getCitiesByName('Los Angeles', 'US')
    expect(hits.length).toBeGreaterThan(0)
    expect(hits[0].city.name).toMatch(/Los Angeles/i)
  })

  it('returns null/empty for unknown country codes', async () => {
    expect(await client.getCountryByShort('XX')).toBeNull()
    expect(await client.getCities('XX', 'California')).toBeNull()
    expect(await client.getCitiesByName('Los Angeles', 'XX')).toEqual([])
  })
})

describe('Data integrity', () => {
  it('keeps critical country records shaped correctly', () => {
    for (const code of ['US', 'CA', 'GB', 'AU', 'IN', 'MX', 'TR', 'AR', 'NG']) {
      const country = getCountryByShort(code)
      expect(country).toBeTruthy()
      expect(country?.name).toBeTruthy()
      expect(country?.states).toBeTruthy()
      expect(Object.keys(country!.states).length).toBeGreaterThan(0)
    }
  })

  it('publishes the 64 canonical Bangladesh districts and corrected district-seat cities', () => {
    expect(getStatesByShort('BD')?.sort()).toEqual([
      'Bagerhat',
      'Bandarban',
      'Barguna',
      'Barishal',
      'Bhola',
      'Bogura',
      'Brahmanbaria',
      'Chandpur',
      'Chapainawabganj',
      'Chattogram',
      'Chuadanga',
      "Cox's Bazar",
      'Cumilla',
      'Dhaka',
      'Dinajpur',
      'Faridpur',
      'Feni',
      'Gaibandha',
      'Gazipur',
      'Gopalganj',
      'Habiganj',
      'Jamalpur',
      'Jashore',
      'Jhalokati',
      'Jhenaidah',
      'Joypurhat',
      'Khagrachhari',
      'Khulna',
      'Kishoreganj',
      'Kurigram',
      'Kushtia',
      'Lakshmipur',
      'Lalmonirhat',
      'Madaripur',
      'Magura',
      'Manikganj',
      'Meherpur',
      'Moulvibazar',
      'Munshiganj',
      'Mymensingh',
      'Naogaon',
      'Narail',
      'Narayanganj',
      'Narsingdi',
      'Natore',
      'Netrokona',
      'Nilphamari',
      'Noakhali',
      'Pabna',
      'Panchagarh',
      'Patuakhali',
      'Pirojpur',
      'Rajbari',
      'Rajshahi',
      'Rangamati',
      'Rangpur',
      'Satkhira',
      'Shariatpur',
      'Sherpur',
      'Sirajganj',
      'Sunamganj',
      'Sylhet',
      'Tangail',
      'Thakurgaon',
    ])

    for (const district of [
      'Barishal',
      'Bogura',
      'Chattogram',
      'Cumilla',
      'Gaibandha',
      'Jashore',
      'Jhalokati',
      'Jhenaidah',
      'Khagrachhari',
      'Kishoreganj',
      'Kushtia',
      'Mymensingh',
      'Naogaon',
      'Narail',
      'Natore',
      'Netrokona',
      'Sylhet',
      'Tangail',
    ]) {
      expect(getCities('BD', district)).toContain(district)
    }

    expect(getCities('BD', 'Chapainawabganj')).toContain('Chapainawabganj')
  })
})
