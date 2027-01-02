import { PLATFORMS, sameVersion } from './format';

const sum = (numbers) => numbers.reduce((total, n) => total + n, 0);

/**
 * What `products` cost together.
 * `stores`: the total in each store that sells all of them, cheapest first.
 * `partial`: stores that sell only some of them, so their totals can't be compared.
 * `split`: the total when each product is bought in its own cheapest store.
 */
export function totalsOf(products) {
  const totals = Object.keys(PLATFORMS).map((platform) => {
    const prices = products.flatMap((p) => sameVersion(p.listings).filter((l) => l.platform === platform).map((l) => l.price));
    return { platform, price: sum(prices), count: prices.length };
  });
  return {
    stores: totals.filter((t) => t.count === products.length).sort((a, b) => a.price - b.price),
    partial: totals.filter((t) => t.count > 0 && t.count < products.length),
    split: sum(products.map((p) => p.lowest.price)),
  };
}
