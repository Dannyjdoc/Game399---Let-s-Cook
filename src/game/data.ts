import type { Allergen, Diet, Ingredient, IngredientId, Recipe, RecipeId } from './types'

export const INGREDIENTS: Record<IngredientId, Ingredient> = {
  bun: {
    id: 'bun',
    name: 'Bun',
    color: 0xd2a679,
    tags: ['vegetarian'],
    allergens: ['gluten'],
  },
  lettuce: { id: 'lettuce', name: 'Lettuce', color: 0x4caf50, tags: ['vegan', 'vegetarian'], allergens: [] },
  tomato: { id: 'tomato', name: 'Tomato', color: 0xe53935, tags: ['vegan', 'vegetarian'], allergens: [] },
  onion: { id: 'onion', name: 'Onion', color: 0xfdd835, tags: ['vegan', 'vegetarian'], allergens: [] },
  pickles: { id: 'pickles', name: 'Pickles', color: 0x7cb342, tags: ['vegan', 'vegetarian'], allergens: [] },
  cheese: { id: 'cheese', name: 'Cheese', color: 0xfff59d, tags: ['vegetarian', 'dairy'], allergens: ['dairy'] },
  egg: { id: 'egg', name: 'Egg', color: 0xfff8e1, tags: ['vegetarian', 'eggs'], allergens: ['eggs'] },
  mayo: { id: 'mayo', name: 'Mayo', color: 0xf5f5f5, tags: ['vegetarian', 'eggs'], allergens: ['eggs'] },
  ketchup: { id: 'ketchup', name: 'Ketchup', color: 0xd32f2f, tags: ['vegan', 'vegetarian'], allergens: [] },
  mustard: { id: 'mustard', name: 'Mustard', color: 0xffc107, tags: ['vegan', 'vegetarian'], allergens: [] },
  soySauce: { id: 'soySauce', name: 'Soy sauce', color: 0x4e342e, tags: ['vegan', 'vegetarian', 'soy'], allergens: ['soy', 'gluten'] },
  tofu: { id: 'tofu', name: 'Tofu', color: 0xe0e0e0, tags: ['vegan', 'vegetarian', 'soy'], allergens: ['soy'] },
  mushroom: { id: 'mushroom', name: 'Mushroom', color: 0x6d4c41, tags: ['vegan', 'vegetarian'], allergens: [] },
  rice: { id: 'rice', name: 'Rice', color: 0xfafafa, tags: ['vegan', 'vegetarian'], allergens: [] },
  noodles: { id: 'noodles', name: 'Noodles', color: 0xffe082, tags: ['vegetarian'], allergens: ['gluten'] },
  shrimp: { id: 'shrimp', name: 'Shrimp', color: 0xff8a65, tags: ['shellfish'], allergens: ['shellfish'] },
  salmon: { id: 'salmon', name: 'Salmon', color: 0xff7043, tags: ['fish'], allergens: ['fish'] },
  chicken: { id: 'chicken', name: 'Chicken', color: 0xa1887f, tags: ['meat'], allergens: [] },
  beef: { id: 'beef', name: 'Beef', color: 0x8d3c2d, tags: ['meat'], allergens: [] },
  peanut: { id: 'peanut', name: 'Peanut', color: 0xc9a46a, tags: ['nuts'], allergens: ['nuts'] },
  sesameSeeds: { id: 'sesameSeeds', name: 'Sesame', color: 0xf5deb3, tags: ['sesame'], allergens: ['sesame'] },
  chili: { id: 'chili', name: 'Chili', color: 0xff1744, tags: ['vegan', 'vegetarian', 'spicy'], allergens: [] },
  garlic: { id: 'garlic', name: 'Garlic', color: 0xfff3e0, tags: ['vegan', 'vegetarian'], allergens: [] },
}

export const INGREDIENT_LIST: Ingredient[] = Object.values(INGREDIENTS)

export const RECIPES: Record<RecipeId, Recipe> = {
  veggieWrap: {
    id: 'veggieWrap',
    name: 'Veggie Wrap',
    required: ['lettuce', 'tomato', 'onion'],
    optional: ['pickles', 'mushroom', 'ketchup', 'mustard', 'chili', 'garlic'],
    baseScore: 80,
  },
  cheeseburger: {
    id: 'cheeseburger',
    name: 'Cheeseburger',
    required: ['bun', 'beef', 'cheese'],
    optional: ['lettuce', 'tomato', 'onion', 'pickles', 'ketchup', 'mustard', 'mayo'],
    baseScore: 110,
  },
  tofuBowl: {
    id: 'tofuBowl',
    name: 'Tofu Bowl',
    required: ['rice', 'tofu', 'soySauce'],
    optional: ['mushroom', 'sesameSeeds', 'chili', 'garlic', 'onion'],
    baseScore: 105,
  },
  stirFryNoodles: {
    id: 'stirFryNoodles',
    name: 'Stir-fry Noodles',
    required: ['noodles', 'mushroom', 'soySauce'],
    optional: ['tofu', 'chicken', 'sesameSeeds', 'chili', 'garlic', 'onion'],
    baseScore: 115,
  },
  salmonRice: {
    id: 'salmonRice',
    name: 'Salmon Rice',
    required: ['rice', 'salmon', 'garlic'],
    optional: ['sesameSeeds', 'soySauce', 'chili', 'onion', 'tomato'],
    baseScore: 120,
  },
}

export const RECIPE_LIST: Recipe[] = Object.values(RECIPES)

export function isIngredientAllowedForDiet(diet: Diet, ingredientId: IngredientId): boolean {
  const ing = INGREDIENTS[ingredientId]
  const tags = new Set(ing.tags)
  if (diet === 'omnivore') return true
  if (diet === 'vegetarian') return !tags.has('meat') && !tags.has('fish') && !tags.has('shellfish')
  // vegan
  return (
    !tags.has('meat') &&
    !tags.has('fish') &&
    !tags.has('shellfish') &&
    !tags.has('dairy') &&
    !tags.has('eggs')
  )
}

export function recipeCompatibleWith(
  recipe: Recipe,
  diet: Diet,
  avoidAllergens: Allergen[],
  dislikes: IngredientId[],
): boolean {
  const avoidSet = new Set<Allergen>(avoidAllergens)
  const dislikeSet = new Set<IngredientId>(dislikes)
  const allInRecipe = [...recipe.required, ...recipe.optional]

  for (const ingId of allInRecipe) {
    if (!isIngredientAllowedForDiet(diet, ingId)) return false
    if (dislikeSet.has(ingId) && recipe.required.includes(ingId)) return false
    for (const a of INGREDIENTS[ingId].allergens) {
      if (avoidSet.has(a)) return false
    }
  }

  // Also ensure every required item is allowed (stronger than the loop above, but explicit).
  return recipe.required.every((ingId) => isIngredientAllowedForDiet(diet, ingId))
}

