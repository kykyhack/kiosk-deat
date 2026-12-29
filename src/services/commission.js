// Komisyon D-eat ak lòt komisyon (frè metòd peman) sou yon kòmand.
// Sèvè a kalkile yo lè kòmand lan fèt; si yo pa la (demo), nou kalkile yo ak paramèt restoran an.
export function splitOrder(o, restaurant) {
  if (typeof o.commission === 'number' && typeof o.net === 'number') return { commission: o.commission, fee: o.fee || 0, net: o.net };
  const method = o.payment?.method;
  const commission = Math.round(o.total * (Number(restaurant?.commissionPct) || 0) / 100);
  const fee = Math.round(o.total * (Number(restaurant?.fees?.[method]) || 0) / 100);
  return { commission, fee, net: o.total - commission - fee };
}

export function sumOrders(orders, restaurantFor) {
  return orders.reduce((acc, o) => {
    const s = splitOrder(o, restaurantFor(o));
    acc.total += o.total; acc.commission += s.commission; acc.fee += s.fee; acc.net += s.net; acc.count += 1;
    return acc;
  }, { total: 0, commission: 0, fee: 0, net: 0, count: 0 });
}
