import { SharedArray } from 'k6/data';

export const catalog = new SharedArray('catalog', () => JSON.parse(open('../data/catalog.json')));
