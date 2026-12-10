import { Favourite } from './Favourite.js';
import { Place } from './Place.js';
import { Review } from './Review.js';
import { User } from './User.js';

export { Favourite, Place, Review, User };

export async function initializeModels() {
  await Promise.all(
    [Favourite, Place, Review, User].map((model) => model.init()),
  );
}
