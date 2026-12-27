import { businessSchema, type Business } from './business.schema.ts';

/**
 * Единственное место с фактами о бизнесе. Замените каждую заглушку TODO_… настоящим значением:
 * формат описан в business.schema.ts, полный список показывает `npm run check:launch`.
 */
const data: Business = {
  name: 'TODO_NAME',
  legalName: 'TODO_LEGAL_NAME',
  registrationNumber: 'TODO_REGISTRATION_NUMBER',
  domain: 'TODO_DOMAIN',
  city: { ru: 'Бишкек', ky: 'Бишкек' },
  phone: 'TODO_PHONE',
  whatsapp: 'TODO_WHATSAPP',
  telegram: 'TODO_TELEGRAM',
  email: 'TODO_EMAIL',
  address: 'TODO_ADDRESS',
  hours: { days: 'TODO_HOURS_DAYS', opens: 'TODO_HOURS_OPENS', closes: 'TODO_HOURS_CLOSES' },
  prices: {
    visit: 'TODO_PRICE_VISIT',
    diagnostics: 'TODO_PRICE_DIAGNOSTICS',
    diagnosticsFreeWithRepair: 'TODO_DIAGNOSTICS_RULE',
    repairsFrom: {
      clog: 'TODO_PRICE_CLOG',
      pump: 'TODO_PRICE_PUMP',
      heater: 'TODO_PRICE_HEATER',
      'inlet-valve': 'TODO_PRICE_INLET_VALVE',
      'belt-brushes': 'TODO_PRICE_BELT_BRUSHES',
      bearings: 'TODO_PRICE_BEARINGS',
      suspension: 'TODO_PRICE_SUSPENSION',
      'door-lock': 'TODO_PRICE_DOOR_LOCK',
      'door-seal': 'TODO_PRICE_DOOR_SEAL',
      electronics: 'TODO_PRICE_ELECTRONICS',
    },
  },
  warranty: { laborMonths: 'TODO_WARRANTY_LABOR', partsMonths: 'TODO_WARRANTY_PARTS' },
  payment: 'TODO_PAYMENT_METHODS',
  foundedYear: 'TODO_FOUNDED_YEAR',
  legalUpdated: 'TODO_LEGAL_DATE',
  serviceDistricts: [
    { ru: 'Ленинский', ky: 'Ленин' },
    { ru: 'Октябрьский', ky: 'Октябрь' },
    { ru: 'Первомайский', ky: 'Биринчи Май' },
    { ru: 'Свердловский', ky: 'Свердлов' },
  ],
  serviceAreas: [
    { ru: 'Центр города', ky: 'Шаардын борбору' },
    { ru: 'Асанбай', ky: 'Асанбай' },
    { ru: 'Джал', ky: 'Жал' },
    { ru: 'Тунгуч', ky: 'Тунгуч' },
    { ru: 'Кок-Жар', ky: 'Көк-Жар' },
    { ru: 'Восток-5', ky: 'Восток-5' },
    { ru: 'Аламедин-1', ky: 'Аламүдүн-1' },
    { ru: 'Южные микрорайоны', ky: 'Түштүк кичирайондор' },
    { ru: 'Учкун', ky: 'Учкун' },
    { ru: 'Орто-Сай', ky: 'Орто-Сай' },
    { ru: 'Арча-Бешик', ky: 'Арча-Бешик' },
    { ru: 'Ак-Ордо', ky: 'Ак-Ордо' },
  ],
  reviews: [],
  photos: {},
};

export const business = businessSchema.parse(data);
