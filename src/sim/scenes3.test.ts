import { passes } from './scenes.check';

passes('science-race', { N: 9, least: 0.6 });
passes('barcelona', { N: 9, least: 0.6, venues: ['track', 'combat', 'velodrome', 'tennis', 'pool'] });
passes('commercial', { N: 5, least: 0.5 });
passes('powerhouse', { N: 2, least: 0.4 });
