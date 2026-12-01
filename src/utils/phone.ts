import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

export function normalizeCanadianPhone(input: string): string | null {
  const number = parsePhoneNumberFromString(input, {
    defaultCountry: 'CA',
    extract: false,
  });
  if (!number || number.country !== 'CA' || number.ext || !number.isValid())
    return null;
  if (number.getPossibleCountries().length !== 1) return null;
  return number.number;
}
