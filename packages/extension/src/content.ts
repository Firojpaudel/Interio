import { Storage } from "@plasmohq/storage"
import type { UserContext } from "@/hooks/storage"

// Content script for tracking user browsing behavior on shopping sites

const storage = new Storage({ area: "local" })

// Shopping site patterns to observe
const SHOPPING_PATTERNS = [
    /amazon\./i,
    /ebay\./i,
    /walmart\./i,
    /target\./i,
    /bestbuy\./i,
    /etsy\./i,
    /aliexpress\./i,
    /shopify\./i,
    /shop\./i,
    /store\./i
]

const isShoppingSite = () => {
    return SHOPPING_PATTERNS.some(pattern => pattern.test(window.location.hostname))
}

// Debounce helper
function debounce<T extends (...args: any[]) => void>(fn: T, ms: number): T {
    let timeoutId: ReturnType<typeof setTimeout>
    return ((...args) => {
        clearTimeout(timeoutId)
        timeoutId = setTimeout(() => fn(...args), ms)
    }) as T
}

// Extract product info from page
function extractProductInfo(): { name: string; price?: string; url?: string } | null {
    // Try common selectors for product name
    const nameSelectors = [
        'h1[data-testid="product-title"]',
        '#productTitle',
        'h1.product-title',
        'h1[itemprop="name"]',
        '.product-name h1',
        '[data-hook="product-title"]',
        'h1.pdp-title',
        'h1'
    ]

    let name = ""
    for (const selector of nameSelectors) {
        const el = document.querySelector(selector)
        if (el?.textContent?.trim()) {
            name = el.textContent.trim().slice(0, 100) // Limit length
            break
        }
    }

    if (!name) return null

    // Try to find price
    const priceSelectors = [
        '[data-testid="price"]',
        '.price-current',
        '#priceblock_ourprice',
        '.product-price',
        '[itemprop="price"]',
        '.a-price .a-offscreen'
    ]

    let price = ""
    for (const selector of priceSelectors) {
        const el = document.querySelector(selector)
        if (el?.textContent?.trim()) {
            price = el.textContent.trim()
            break
        }
    }

    return { name, price, url: window.location.href }
}

// Extract search query
function extractSearchQuery(): string | null {
    // Common search param names
    const searchParams = ['q', 'query', 'search', 'keyword', 'keywords', 'k', 's']
    const urlParams = new URLSearchParams(window.location.search)

    for (const param of searchParams) {
        const value = urlParams.get(param)
        if (value?.trim()) {
            return value.trim()
        }
    }

    return null
}

// Update storage with user context
async function updateUserContext(update: Partial<UserContext>) {
    const current = await storage.get<UserContext>("user_context") || {
        recentSearches: [],
        viewedProducts: [],
        cartItems: [],
        lastUpdated: Date.now()
    }

    if (update.recentSearches) {
        const search = update.recentSearches[0]
        if (search && !current.recentSearches.includes(search)) {
            current.recentSearches = [search, ...current.recentSearches].slice(0, 10)
        }
    }

    if (update.viewedProducts && update.viewedProducts[0]) {
        const product = update.viewedProducts[0]
        const exists = current.viewedProducts.some(p => p.name === product.name)
        if (!exists) {
            current.viewedProducts = [product, ...current.viewedProducts].slice(0, 20)
        }
    }

    current.lastUpdated = Date.now()
    await storage.set("user_context", current)
}

// Main content script logic
async function main() {
    if (!isShoppingSite()) return

    console.log("[Interio] Observing shopping behavior on:", window.location.hostname)

    // Track search queries
    const searchQuery = extractSearchQuery()
    if (searchQuery) {
        await updateUserContext({ recentSearches: [searchQuery] })
    }

    // Track product views (debounced to avoid spam)
    const trackProduct = debounce(async () => {
        const product = extractProductInfo()
        if (product) {
            await updateUserContext({ viewedProducts: [product] })
        }
    }, 2000)

    // Initial product check
    trackProduct()

    // Watch for SPA navigation
    const observer = new MutationObserver(() => {
        trackProduct()
    })

    observer.observe(document.body, {
        childList: true,
        subtree: true
    })
}

// Run when DOM is ready
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", main)
} else {
    main()
}

export { }
