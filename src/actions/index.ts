import * as friends from './friends';
import { remove, setVisibility } from './recipe';

export const server = {
  recipe: { setVisibility, remove },
  friends: { request: friends.request, accept: friends.accept, remove: friends.remove },
};
