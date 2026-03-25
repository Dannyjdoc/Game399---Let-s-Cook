import { INGREDIENTS, RECIPE_LIST, recipeCompatibleWith } from './data'
import type { Allergen, CustomerProfile, Diet, IngredientId, Order, Recipe, ValidationResult } from './types'

function pickOne<T>(arr: readonly T[], rand: () => number): T {
  return arr[Math.floor(rand() * arr.length)]!
}

function shuffleInPlace<T>(arr: T[], rand: () => number) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j]!, arr[i]!]
  }
}

function randomId(prefix: string, rand: () => number): string {
  const a = Math.floor(rand() * 1e9).toString(16)
  const b = Math.floor(rand() * 1e9).toString(16)
  return `${prefix}_${a}${b}`
}

const ALL_ALLERGENS: Allergen[] = ['gluten', 'dairy', 'eggs', 'nuts', 'soy', 'sesame', 'shellfish', 'fish']
const DIETS: Diet[] = ['omnivore', 'vegetarian', 'vegan']

function buildCustomerForRecipe(recipe: Recipe, rand: () => number): CustomerProfile {
  const diet = pickOne(DIETS, rand)

  // Build avoid allergens from allergens NOT present in the recipe, to keep it solvable.
  const recipeAllergens = new Set<Allergen>()
  for (const ingId of [...recipe.required, ...recipe.optional]) {
    for (const a of INGREDIENTS[ingId].allergens) recipeAllergens.add(a)
  }
  const allergenPool = ALL_ALLERGENS.filter((a) => !recipeAllergens.has(a))
  shuffleInPlace(allergenPool, rand)
  const avoidCount = Math.min(allergenPool.length, rand() < 0.55 ? 1 : rand() < 0.8 ? 2 : 0)
  const avoidAllergens = allergenPool.slice(0, avoidCount)

  // Dislikes: pick optional ingredients (never required) so the order remains doable.
  const optional = [...recipe.optional]
  shuffleInPlace(optional, rand)
  const dislikeCount = Math.min(optional.length, rand() < 0.6 ? 1 : 0)
  const dislikes = optional.slice(0, dislikeCount)

  // If diet makes recipe invalid, downgrade diet until compatible.
  let finalDiet: Diet = diet
  if (!recipeCompatibleWith(recipe, finalDiet, avoidAllergens, dislikes)) {
    finalDiet = 'omnivore'
    if (!recipeCompatibleWith(recipe, finalDiet, avoidAllergens, dislikes)) {
      finalDiet = 'vegetarian'
      if (!recipeCompatibleWith(recipe, finalDiet, avoidAllergens, dislikes)) finalDiet = 'vegan'
    }
  }

  return { diet: finalDiet, avoidAllergens, dislikes }
}

export type GameConfig = {
  orderTimeMs: number
}

export const DEFAULT_CONFIG: GameConfig = {
  orderTimeMs: 45_000,
}

export function createOrder(nowMs: number, rand: () => number, cfg: GameConfig = DEFAULT_CONFIG): Order {
  // pick a recipe first, then generate constraints that keep it solvable
  const recipe = pickOne(RECIPE_LIST, rand)
  const customer = buildCustomerForRecipe(recipe, rand)

  // Ensure the recipe is compatible; if not, fall back to a compatible recipe.
  const compatible = recipeCompatibleWith(recipe, customer.diet, customer.avoidAllergens, customer.dislikes)
    ? recipe
    : RECIPE_LIST.find((r) => recipeCompatibleWith(r, customer.diet, customer.avoidAllergens, customer.dislikes)) ?? recipe

  return {
    id: randomId('order', rand),
    createdAtMs: nowMs,
    expiresAtMs: nowMs + cfg.orderTimeMs,
    recipe: compatible,
    customer,
  }
}

export function validateDish(order: Order, plate: IngredientId[], nowMs: number): ValidationResult {
  const violations: string[] = []

  if (nowMs > order.expiresAtMs) {
    return { ok: false, reason: 'Too late — the customer left!', violations: ['Order expired'] }
  }

  const requiredSet = new Set(order.recipe.required)
  const plateCounts = new Map<IngredientId, number>()
  for (const ing of plate) plateCounts.set(ing, (plateCounts.get(ing) ?? 0) + 1)

  const missing = order.recipe.required.filter((req) => !plateCounts.has(req))
  if (missing.length) violations.push(`Missing required: ${missing.map((x) => INGREDIENTS[x].name).join(', ')}`)

  // Allergens + diet + dislikes checks
  const avoidAllergens = new Set(order.customer.avoidAllergens)
  const dislikes = new Set(order.customer.dislikes)

  for (const ingId of plate) {
    const ing = INGREDIENTS[ingId]
    for (const a of ing.allergens) {
      if (avoidAllergens.has(a)) violations.push(`Contains allergen: ${a} (${ing.name})`)
    }
    if (dislikes.has(ingId)) violations.push(`Contains disliked ingredient: ${ing.name}`)
  }

  // Diet checks
  const diet = order.customer.diet
  for (const ingId of plate) {
    const tags = new Set(INGREDIENTS[ingId].tags)
    if (diet === 'vegetarian' && (tags.has('meat') || tags.has('fish') || tags.has('shellfish'))) {
      violations.push(`Not vegetarian: ${INGREDIENTS[ingId].name}`)
    }
    if (
      diet === 'vegan' &&
      (tags.has('meat') || tags.has('fish') || tags.has('shellfish') || tags.has('dairy') || tags.has('eggs'))
    ) {
      violations.push(`Not vegan: ${INGREDIENTS[ingId].name}`)
    }
  }

  // Extra ingredients are allowed but reduce score slightly if they aren't in recipe (messy plate).
  const allowedSet = new Set([...order.recipe.required, ...order.recipe.optional])
  const extras = plate.filter((x) => !allowedSet.has(x))
  if (extras.length) violations.push(`Off-recipe extras: ${extras.map((x) => INGREDIENTS[x].name).join(', ')}`)

  if (violations.length) return { ok: false, reason: 'Order failed', violations }

  // Scoring
  const bonuses: string[] = []
  let score = order.recipe.baseScore

  // Speed bonus
  const timeLeft = Math.max(0, order.expiresAtMs - nowMs)
  const speedBonus = Math.floor((timeLeft / (order.expiresAtMs - order.createdAtMs)) * 30)
  if (speedBonus > 0) {
    score += speedBonus
    bonuses.push(`Speed +${speedBonus}`)
  }

  // Small plate bonus: fewer ingredients (but still complete)
  const sizeBonus = Math.max(0, 12 - plate.length)
  if (sizeBonus > 0) {
    score += sizeBonus
    bonuses.push(`Clean plate +${sizeBonus}`)
  }

  return { ok: true, score, bonuses }
}

