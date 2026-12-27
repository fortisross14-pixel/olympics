// The dev pages wait for the sculpted people, as the game does.
import { loadPeople, whenPeople } from '../src/three/people';
loadPeople(); await new Promise<void>((ok) => whenPeople(ok));
