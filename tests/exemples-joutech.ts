/** Pages de liste inventées, au format de la boutique publique de Joutech (WooCommerce, thème WoodMart). */
export type Fake = { id: number; name: string; sku?: string; price?: string; was?: string; to?: string; stock?: boolean }

const amount = (value: string) => `<span class="woocommerce-Price-amount amount"><bdi>${value}&nbsp;<span class="woocommerce-Price-currencySymbol" translate="no" dir="auto">DH</span></bdi></span>`
const price = ({ price: now, was, to }: Fake) => now === undefined ? "" : `<span class="price">${
  was ? `<del aria-hidden="true">${amount(was)}</del> <span class="screen-reader-text">Le prix initial était : ${was}&nbsp;DH.</span><ins aria-hidden="true">${amount(now)}</ins><span class="screen-reader-text">Le prix actuel est : ${now}&nbsp;DH.</span>`
    : to ? `${amount(now)} <span aria-hidden="true">&#8211;</span> ${amount(to)}` : amount(now)}<small class="woocommerce-price-suffix"> TTC</small></span>`

const card = (item: Fake) => {
  const slug = "https://joutech.ma/produit-" + item.id + "/"
  return `<div class="wd-product wd-col product-list-item product-grid-item product type-product post-${item.id} status-publish ${item.stock === false ? "outofstock" : "instock"} product_cat-essai taxable product-type-simple" data-loop="1" data-id="${item.id}">
<div class="wd-product-wrapper product-wrapper"><div class="wd-product-thumb"><a href="${slug}" class="wd-product-img-link product-image-link" aria-label="${item.name}"><img alt="" src="https://joutech.ma/x.webp"></a>
<div class="wd-quick-view-btn"><a href="${slug}" class="open-quick-view" data-id="${item.id}">Aperçu rapide</a></div></div>
<div class="product-list-content wd-scroll"><h3 class="wd-entities-title"><a href="${slug}">${item.name}</a></h3>
${price(item)}<div class="woocommerce-product-details__short-description"><p>Livré avec un bon de 50&nbsp;DH</p></div>
<div class="wd-add-btn wd-add-btn-replace"><a href="${slug}?add-to-cart=${item.id}" class="button add_to_cart_button" data-product_id="${item.id}"${item.sku === undefined ? "" : ` data-product_sku="${item.sku}"`}>Ajouter au panier</a></div></div></div></div>`
}

export const fakePage = (items: Fake[], page: number, pages: number) => `<!doctype html><html><body><p class="woocommerce-result-count">Affichage</p>
<div class="products wd-products">${items.map(card).join("\n")}</div>
<ul class="page-numbers">${Array.from({ length: pages }, (_, index) => index + 1 === page ? `<li><span class="page-numbers current">${page}</span></li>` : `<li><a class="page-numbers" href="https://joutech.ma/shop/page/${index + 1}/">${index + 1}</a></li>`).join("")}</ul></body></html>`

export const fakeRobots = "User-agent: *\nContent-Signal: search=yes,ai-train=no\nAllow: /\n\nUser-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /wp-admin/\nDisallow: /*?\nDisallow: /cart/\n"

/** Un faux Joutech : pages, refus et consultations comptées. */
export function fakeJoutech(items: Fake[], { perPage = 12, robots = fakeRobots, status = {} as Record<number, number> } = {}) {
  const pages = Math.max(1, Math.ceil(items.length / perPage)), calls: string[] = []
  const get = async (address: string) => {
    calls.push(address)
    const { pathname } = new URL(address)
    if (pathname === "/robots.txt") return new Response(robots)
    const page = pathname === "/shop/" ? 1 : Number(pathname.match(/^\/shop\/page\/(\d+)\/$/)?.[1])
    if (status[page]) return new Response("", { status: status[page] })
    return page >= 1 && page <= pages ? new Response(fakePage(items.slice((page - 1) * perPage, page * perPage), page, pages)) : new Response("", { status: 404 })
  }
  return { get, calls, pages }
}
