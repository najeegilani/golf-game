// Content packs. An update adds a pack here (or a course in courses/index.js) and old saves carry on: ids never change, only new ones come.
import { ITEMS, LEVEL_PRIZES, itemById } from './items.js';
import { DAILY, CAREER } from './missions.js';
import { EVENTS, eventOf, weekOf } from './events.js';
export const PACKS = [{ id: 'core', version: '2.0', name: 'Long Shadow Golf', items: ITEMS, missions: { daily: DAILY, career: CAREER }, events: EVENTS }];
export { ITEMS, LEVEL_PRIZES, itemById, DAILY, CAREER, EVENTS, eventOf, weekOf };
