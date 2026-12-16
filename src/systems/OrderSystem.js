import { RECIPES, CUSTOMER_TYPES } from '../core/config.js';
import { notify, emit } from '../core/GameState.js';
import { loseCustomer, customerName, orderName } from './CustomerSystem.js';
import { award } from './ScoringSystem.js';
import { noticeSabotage } from './SuspicionSystem.js';

export const openOrders = state => state.customers.filter(c => c.mode === 'waiting');

export function takeOrder(state, player, customer) {
  if (customer.mode !== 'ordering') return false;
  customer.mode = 'waiting';
  customer.patience = 1;
  award(player, 'order');
  notify(state, `Order taken: ${orderName(customer)}.`, 'info', player.id);
  return true;
}

export function serve(state, player, customer) {
  if (customer.mode !== 'waiting' || player.carry?.type !== 'drink' || customer.annoyed > 0) return false;
  const id = player.carry.id, special = RECIPES[id].special;
  if (id !== customer.order && !special) {       // wrong drink: they take offence
    customer.patience -= 0.4;
    customer.annoyed = state.config.wrongDrinkCooldown;
    (customer.saboteurs ??= []).push(player.id);
    noticeSabotage(state, player, customerName(customer));
    notify(state, `Wrong drink! ${customerName(customer)} wants ${orderName(customer)} and is getting annoyed.`, 'bad', player.id);
    if (customer.patience <= 0) loseCustomer(state, customer);
    return false;
  }
  const price = RECIPES[id].price;
  const tip = Math.round(price * 0.5 * customer.patience * CUSTOMER_TYPES[customer.kind].tip);
  state.stats.revenue += price + tip;
  state.stats.tips += tip;
  state.stats.served++;
  state.stats.satisfactionSum += Math.round(50 + 50 * customer.patience) + (special ? 20 : 0);
  player.served++;
  for (const need of RECIPES[id].needs) state.used[need] = (state.used[need] ?? 0) + 1;
  award(player, 'serve');
  player.carry = null;
  customer.mode = 'drinking';
  customer.timer = state.config.drinkSeconds;
  emit(state, 'served', { player: player.id, drink: id, regular: customer.regular });
  notify(state, `Served! +${price} gold, +${tip} tip.`, 'good', player.id);
  return true;
}
