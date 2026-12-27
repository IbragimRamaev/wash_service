import { businessSchema, repairIds } from '@/config/business.schema.ts';

/** Полностью заполненные вымышленные данные: проверяют, как сайт поведёт себя после заполнения. */
export const filledBusiness = businessSchema.parse({
  name: 'Тестовый сервис',
  legalName: 'ОсОО «Тест»',
  registrationNumber: '01234567890123',
  domain: 'example.kg',
  city: { ru: 'Бишкек', ky: 'Бишкек' },
  phone: '+996700123456',
  whatsapp: '+996700123456',
  telegram: 'test_service',
  email: 'test@example.kg',
  address: { ru: 'ул. Тестовая, 1', ky: 'Тест көчөсү, 1' },
  hours: { days: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], opens: '09:00', closes: '20:00' },
  prices: {
    visit: 0,
    diagnostics: 500,
    diagnosticsFreeWithRepair: true,
    repairsFrom: Object.fromEntries(repairIds.map((id, index) => [id, 1500 + index * 100])),
  },
  warranty: { laborMonths: 3, partsMonths: 6 },
  payment: ['cash', 'qr'],
  foundedYear: 2015,
  legalUpdated: '2027-01-15',
  serviceDistricts: [{ ru: 'Ленинский', ky: 'Ленин' }],
  serviceAreas: [{ ru: 'Джал', ky: 'Жал' }],
  reviews: [],
  photos: {},
});
