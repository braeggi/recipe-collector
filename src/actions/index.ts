import * as friends from './friends';
import { remove, setVisibility, update } from './recipe';

export const server = {
  recipe: { setVisibility, update, remove },
  friends: { request: friends.request, accept: friends.accept, remove: friends.remove },
};
